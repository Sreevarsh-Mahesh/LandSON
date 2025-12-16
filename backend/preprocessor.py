"""
Land Deed OCR System - Image Preprocessor
Handles image enhancement, deskewing, and PDF conversion for optimal OCR performance.
"""

import io
import cv2
import numpy as np
from PIL import Image
from typing import List, Union, Tuple
import fitz  # PyMuPDF


class DocumentPreprocessor:
    """Preprocesses documents for optimal OCR extraction."""
    
    def __init__(self, dpi: int = 300):
        self.dpi = dpi
    
    def pdf_to_images(self, pdf_bytes: bytes) -> List[np.ndarray]:
        """Convert PDF bytes to list of images."""
        images = []
        try:
            pdf_document = fitz.open(stream=pdf_bytes, filetype="pdf")
            for page_num in range(len(pdf_document)):
                page = pdf_document[page_num]
                # Render at high DPI for better OCR
                mat = fitz.Matrix(self.dpi / 72, self.dpi / 72)
                pix = page.get_pixmap(matrix=mat)
                img_data = pix.tobytes("png")
                img = Image.open(io.BytesIO(img_data))
                images.append(cv2.cvtColor(np.array(img), cv2.COLOR_RGB2BGR))
            pdf_document.close()
        except Exception as e:
            raise ValueError(f"Failed to process PDF: {str(e)}")
        return images
    
    def bytes_to_image(self, image_bytes: bytes) -> np.ndarray:
        """Convert image bytes to numpy array."""
        img = Image.open(io.BytesIO(image_bytes))
        if img.mode != 'RGB':
            img = img.convert('RGB')
        return cv2.cvtColor(np.array(img), cv2.COLOR_RGB2BGR)
    
    def enhance_image(self, image: np.ndarray) -> np.ndarray:
        """Apply image enhancement for better OCR results."""
        # Convert to grayscale
        if len(image.shape) == 3:
            gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
        else:
            gray = image.copy()
        
        # Apply adaptive histogram equalization for contrast
        clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8))
        enhanced = clahe.apply(gray)
        
        # Denoise
        denoised = cv2.fastNlMeansDenoising(enhanced, None, 10, 7, 21)
        
        # Apply slight sharpening
        kernel = np.array([[-1, -1, -1],
                          [-1,  9, -1],
                          [-1, -1, -1]])
        sharpened = cv2.filter2D(denoised, -1, kernel)
        
        return sharpened
    
    def deskew(self, image: np.ndarray) -> np.ndarray:
        """Correct image skew/rotation."""
        if len(image.shape) == 3:
            gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
        else:
            gray = image.copy()
        
        # Detect edges
        edges = cv2.Canny(gray, 50, 150, apertureSize=3)
        
        # Detect lines using Hough transform
        lines = cv2.HoughLinesP(edges, 1, np.pi/180, 100, 
                                minLineLength=100, maxLineGap=10)
        
        if lines is None:
            return image
        
        # Calculate angles
        angles = []
        for line in lines:
            x1, y1, x2, y2 = line[0]
            if x2 - x1 != 0:
                angle = np.arctan2(y2 - y1, x2 - x1) * 180 / np.pi
                if abs(angle) < 45:  # Only consider near-horizontal lines
                    angles.append(angle)
        
        if not angles:
            return image
        
        # Use median angle for rotation
        median_angle = np.median(angles)
        
        if abs(median_angle) < 0.5:  # Skip if nearly straight
            return image
        
        # Rotate image
        (h, w) = image.shape[:2]
        center = (w // 2, h // 2)
        M = cv2.getRotationMatrix2D(center, median_angle, 1.0)
        rotated = cv2.warpAffine(image, M, (w, h), 
                                  flags=cv2.INTER_CUBIC,
                                  borderMode=cv2.BORDER_REPLICATE)
        
        return rotated
    
    def binarize(self, image: np.ndarray) -> np.ndarray:
        """Convert to binary image using adaptive thresholding."""
        if len(image.shape) == 3:
            gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
        else:
            gray = image.copy()
        
        # Adaptive thresholding works better for varied lighting
        binary = cv2.adaptiveThreshold(
            gray, 255, cv2.ADAPTIVE_THRESH_GAUSSIAN_C, 
            cv2.THRESH_BINARY, 11, 2
        )
        
        return binary
    
    def remove_noise(self, image: np.ndarray) -> np.ndarray:
        """Remove small noise spots from binary image."""
        # Morphological operations to clean up
        kernel = np.ones((2, 2), np.uint8)
        opened = cv2.morphologyEx(image, cv2.MORPH_OPEN, kernel)
        closed = cv2.morphologyEx(opened, cv2.MORPH_CLOSE, kernel)
        return closed
    
    def process(self, file_bytes: bytes, filename: str) -> List[np.ndarray]:
        """
        Full preprocessing pipeline.
        Returns list of processed images ready for OCR.
        """
        # Determine file type and convert to images
        if filename.lower().endswith('.pdf'):
            images = self.pdf_to_images(file_bytes)
        else:
            images = [self.bytes_to_image(file_bytes)]
        
        processed_images = []
        for img in images:
            # Apply preprocessing pipeline
            deskewed = self.deskew(img)
            enhanced = self.enhance_image(deskewed)
            processed_images.append(enhanced)
        
        return processed_images
    
    def get_original_for_display(self, file_bytes: bytes, filename: str) -> List[np.ndarray]:
        """Get original images (deskewed only) for display purposes."""
        if filename.lower().endswith('.pdf'):
            images = self.pdf_to_images(file_bytes)
        else:
            images = [self.bytes_to_image(file_bytes)]
        
        return [self.deskew(img) for img in images]
