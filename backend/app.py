from flask import Flask, request, send_file, jsonify
from flask_cors import CORS
import cv2
import numpy as np
import os
from werkzeug.utils import secure_filename
import uuid
from pathlib import Path

app = Flask(__name__)
CORS(app)

UPLOAD_FOLDER = 'uploads'
OUTPUT_FOLDER = 'outputs'
Path(UPLOAD_FOLDER).mkdir(exist_ok=True)
Path(OUTPUT_FOLDER).mkdir(exist_ok=True)

app.config['UPLOAD_FOLDER'] = UPLOAD_FOLDER
app.config['OUTPUT_FOLDER'] = OUTPUT_FOLDER
app.config['MAX_CONTENT_LENGTH'] = 500 * 1024 * 1024  # 500MB max file size

ALLOWED_EXTENSIONS = {'mp4', 'avi', 'mov', 'mkv'}

def allowed_file(filename):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS

def remove_watermark(input_path, output_path, x, y, width, height):
    """Remove watermark from video using OpenCV inpainting"""
    cap = cv2.VideoCapture(input_path)
    
    if not cap.isOpened():
        raise Exception("Could not open video file")
    
    # Get video properties
    fps = int(cap.get(cv2.CAP_PROP_FPS))
    frame_width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
    frame_height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
    total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    
    # Create video writer
    fourcc = cv2.VideoWriter_fourcc(*'mp4v')
    out = cv2.VideoWriter(output_path, fourcc, fps, (frame_width, frame_height))
    
    # Create mask for watermark area
    mask = np.zeros((frame_height, frame_width), dtype=np.uint8)
    cv2.rectangle(mask, (x, y), (x + width, y + height), 255, -1)
    
    frame_count = 0
    while cap.isOpened():
        ret, frame = cap.read()
        if not ret:
            break
        
        # Apply inpainting to remove watermark
        result = cv2.inpaint(frame, mask, 3, cv2.INPAINT_TELEA)
        
        out.write(result)
        frame_count += 1
        
        if frame_count % 30 == 0:
            print(f"Processed {frame_count}/{total_frames} frames")
    
    cap.release()
    out.release()
    print(f"Processing complete! Output saved to {output_path}")

@app.route('/api/remove-watermark', methods=['POST'])
def remove_watermark_endpoint():
    try:
        # Check if video file is present
        if 'video' not in request.files:
            return jsonify({'error': 'No video file provided'}), 400
        
        file = request.files['video']
        
        if file.filename == '':
            return jsonify({'error': 'No selected file'}), 400
        
        if not allowed_file(file.filename):
            return jsonify({'error': 'Invalid file type'}), 400
        
        # Get rectangle coordinates
        try:
            x = int(request.form['x'])
            y = int(request.form['y'])
            width = int(request.form['width'])
            height = int(request.form['height'])
        except (KeyError, ValueError):
            return jsonify({'error': 'Invalid coordinates'}), 400
        
        # Generate unique filenames
        unique_id = str(uuid.uuid4())
        input_filename = f"{unique_id}_input.mp4"
        output_filename = f"{unique_id}_output.mp4"
        
        input_path = os.path.join(app.config['UPLOAD_FOLDER'], input_filename)
        output_path = os.path.join(app.config['OUTPUT_FOLDER'], output_filename)
        
        # Save uploaded file
        file.save(input_path)
        
        # Process video
        remove_watermark(input_path, output_path, x, y, width, height)
        
        # Clean up input file
        os.remove(input_path)
        
        # Send processed video
        return send_file(
            output_path,
            mimetype='video/mp4',
            as_attachment=True,
            download_name='processed_video.mp4'
        )
        
    except Exception as e:
        print(f"Error: {str(e)}")
        return jsonify({'error': str(e)}), 500

@app.route('/')
def index():
    return jsonify({'message': 'Watermark Remover API', 'status': 'running'})

@app.route('/api/health', methods=['GET'])
def health():
    return jsonify({'status': 'ok'})

if __name__ == '__main__':
    app.run(debug=True, host='0.0.0.0', port=5000)