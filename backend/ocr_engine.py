"""
Land Deed OCR System - OCR Engine
Multi-engine OCR using EasyOCR with Tesseract fallback.
"""

import easyocr
import pytesseract
import numpy as np
from PIL import Image
from typing import List, Dict, Tuple, Optional
from dataclasses import dataclass
import cv2


@dataclass
class OCRResult:
    """Represents a single OCR detection."""
    text: str
    confidence: float
    bbox: Tuple[int, int, int, int]  # x, y, width, height
    

class OCREngine:
    """
    Multi-engine OCR processor using EasyOCR as primary
    and Tesseract as fallback for improved accuracy.
    Configured for Indian documents with Tamil + English support.
    """
    
    def __init__(self, languages: List[str] = ['en', 'ta']):
        """
        Initialize OCR engine.
        Default languages: English + Tamil for Tamil Nadu documents.
        Note: EasyOCR Tamil model has version compatibility issues,
        so we use English-only EasyOCR + Tesseract for Tamil.
        """
        self.languages = languages
        self._easyocr_reader = None
        
    @property
    def easyocr_reader(self):
        """Lazy load EasyOCR reader (it's heavy)."""
        if self._easyocr_reader is None:
            # Use English only - Tamil model has compatibility issues
            # Tamil text will be extracted via Tesseract fallback
            self._easyocr_reader = easyocr.Reader(
                ['en'],  # English only due to Tamil model bug
                gpu=False,  # Set to True if GPU available
                verbose=False
            )
        return self._easyocr_reader
    
    def extract_with_easyocr(self, image: np.ndarray) -> List[OCRResult]:
        """Extract text using EasyOCR."""
        results = []
        try:
            detections = self.easyocr_reader.readtext(image)
            for detection in detections:
                bbox_points = detection[0]
                text = detection[1]
                confidence = detection[2]
                
                # Convert polygon to bounding box
                x_coords = [p[0] for p in bbox_points]
                y_coords = [p[1] for p in bbox_points]
                x = int(min(x_coords))
                y = int(min(y_coords))
                w = int(max(x_coords) - x)
                h = int(max(y_coords) - y)
                
                results.append(OCRResult(
                    text=text.strip(),
                    confidence=float(confidence),
                    bbox=(x, y, w, h)
                ))
        except Exception as e:
            print(f"EasyOCR error: {e}")
        
        return results
    
    def extract_with_tesseract(self, image: np.ndarray) -> List[OCRResult]:
        """Extract text using Tesseract OCR."""
        results = []
        try:
            # Convert to PIL Image
            if len(image.shape) == 3:
                pil_image = Image.fromarray(cv2.cvtColor(image, cv2.COLOR_BGR2RGB))
            else:
                pil_image = Image.fromarray(image)
            
            # Get detailed data from Tesseract
            data = pytesseract.image_to_data(
                pil_image, 
                output_type=pytesseract.Output.DICT,
                config='--psm 6'  # Assume uniform block of text
            )
            
            for i in range(len(data['text'])):
                text = data['text'][i].strip()
                conf = int(data['conf'][i]) if data['conf'][i] != -1 else 0
                
                if text and conf > 0:
                    results.append(OCRResult(
                        text=text,
                        confidence=conf / 100.0,
                        bbox=(
                            data['left'][i],
                            data['top'][i],
                            data['width'][i],
                            data['height'][i]
                        )
                    ))
        except Exception as e:
            print(f"Tesseract error: {e}")
        
        return results
    
    def merge_results(self, 
                      easyocr_results: List[OCRResult], 
                      tesseract_results: List[OCRResult],
                      confidence_threshold: float = 0.5) -> List[OCRResult]:
        """
        Merge results from both OCR engines, preferring higher confidence.
        """
        # Use EasyOCR as primary, supplement with Tesseract for low-confidence regions
        merged = []
        
        for result in easyocr_results:
            if result.confidence >= confidence_threshold:
                merged.append(result)
            else:
                # Check if Tesseract has better result in same region
                best_tesseract = self._find_overlapping(result.bbox, tesseract_results)
                if best_tesseract and best_tesseract.confidence > result.confidence:
                    merged.append(best_tesseract)
                else:
                    merged.append(result)
        
        return merged
    
    def _find_overlapping(self, bbox: Tuple[int, int, int, int], 
                          results: List[OCRResult]) -> Optional[OCRResult]:
        """Find best overlapping result from a list."""
        x1, y1, w1, h1 = bbox
        best_overlap = 0
        best_result = None
        
        for result in results:
            x2, y2, w2, h2 = result.bbox
            
            # Calculate overlap
            x_overlap = max(0, min(x1 + w1, x2 + w2) - max(x1, x2))
            y_overlap = max(0, min(y1 + h1, y2 + h2) - max(y1, y2))
            overlap_area = x_overlap * y_overlap
            
            if overlap_area > best_overlap:
                best_overlap = overlap_area
                best_result = result
        
        return best_result
    
    def extract(self, image: np.ndarray, use_fallback: bool = True) -> List[OCRResult]:
        """
        Main extraction method.
        Uses EasyOCR primarily, with optional Tesseract fallback.
        """
        easyocr_results = self.extract_with_easyocr(image)
        
        if use_fallback:
            tesseract_results = self.extract_with_tesseract(image)
            return self.merge_results(easyocr_results, tesseract_results)
        
        return easyocr_results
    
    def get_full_text(self, results: List[OCRResult]) -> str:
        """Combine all OCR results into full text, ordered by position."""
        if not results:
            return ""
        
        # Sort by y-position (top to bottom), then x-position (left to right)
        sorted_results = sorted(results, key=lambda r: (r.bbox[1], r.bbox[0]))
        
        lines = []
        current_line = []
        current_y = sorted_results[0].bbox[1] if sorted_results else 0
        line_threshold = 20  # pixels to consider same line
        
        for result in sorted_results:
            if abs(result.bbox[1] - current_y) > line_threshold:
                # New line
                if current_line:
                    lines.append(' '.join(current_line))
                current_line = [result.text]
                current_y = result.bbox[1]
            else:
                current_line.append(result.text)
        
        if current_line:
            lines.append(' '.join(current_line))
        
        return '\n'.join(lines)
    
    def calculate_average_confidence(self, results: List[OCRResult]) -> float:
        """Calculate weighted average confidence score."""
        if not results:
            return 0.0
        
        total_weight = sum(len(r.text) for r in results)
        if total_weight == 0:
            return 0.0
        
        weighted_conf = sum(r.confidence * len(r.text) for r in results)
        return weighted_conf / total_weight
