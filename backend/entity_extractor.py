"""
Land Deed OCR System - Entity Extractor (Tamil Nadu / India)
Extracts structured land deed information from OCR text for Indian documents.
Combines regex patterns with BERT NER for hybrid ML extraction.
Supports both English and Tamil text patterns.
"""

import re
import logging
from typing import Dict, Any, Optional, List, Tuple
from dataclasses import dataclass, field
from datetime import datetime
from dateutil import parser as date_parser

# Import BERT NER extractor
try:
    from ml_extractor import BertNerExtractor
    BERT_AVAILABLE = True
except ImportError:
    BERT_AVAILABLE = False
    logging.warning("BERT NER not available. Install transformers and torch for ML extraction.")

logger = logging.getLogger(__name__)


@dataclass
class ExtractionResult:
    """Holds extracted entity with confidence."""
    value: Any
    confidence: float
    source_text: str = ""


@dataclass 
class TamilNaduDeedData:
    """Structured Tamil Nadu land deed data."""
    # Document Type
    document_type: str = "tamil_nadu_land_deed"
    deed_type: Optional[ExtractionResult] = None  # Sale Deed, Gift Deed, Partition Deed, etc.
    
    # Parties
    vendor_name: Optional[ExtractionResult] = None  # Seller
    vendor_father_name: Optional[ExtractionResult] = None
    vendor_address: Optional[ExtractionResult] = None
    vendor_aadhaar: Optional[ExtractionResult] = None
    vendor_pan: Optional[ExtractionResult] = None
    
    vendee_name: Optional[ExtractionResult] = None  # Buyer
    vendee_father_name: Optional[ExtractionResult] = None
    vendee_address: Optional[ExtractionResult] = None
    vendee_aadhaar: Optional[ExtractionResult] = None
    vendee_pan: Optional[ExtractionResult] = None
    
    # Property Location (Tamil Nadu specific)
    district: Optional[ExtractionResult] = None
    taluk: Optional[ExtractionResult] = None
    village: Optional[ExtractionResult] = None
    survey_number: Optional[ExtractionResult] = None
    subdivision_number: Optional[ExtractionResult] = None
    patta_number: Optional[ExtractionResult] = None
    
    # Property Details
    property_address: Optional[ExtractionResult] = None
    land_extent: Optional[ExtractionResult] = None  # in hectares, acres, cents, sq.ft
    land_type: Optional[ExtractionResult] = None  # Nanjai (wet), Punjai (dry), Manavari, etc.
    boundaries_north: Optional[ExtractionResult] = None
    boundaries_south: Optional[ExtractionResult] = None
    boundaries_east: Optional[ExtractionResult] = None
    boundaries_west: Optional[ExtractionResult] = None
    
    # Transaction Details
    sale_consideration: Optional[ExtractionResult] = None
    market_value: Optional[ExtractionResult] = None
    stamp_duty: Optional[ExtractionResult] = None
    registration_fee: Optional[ExtractionResult] = None
    
    # Registration Details
    document_number: Optional[ExtractionResult] = None
    registration_date: Optional[ExtractionResult] = None
    execution_date: Optional[ExtractionResult] = None
    sub_registrar_office: Optional[ExtractionResult] = None
    book_number: Optional[ExtractionResult] = None
    volume_number: Optional[ExtractionResult] = None
    page_number: Optional[ExtractionResult] = None
    
    # Additional Documents Referenced
    parent_document: Optional[ExtractionResult] = None
    ec_number: Optional[ExtractionResult] = None  # Encumbrance Certificate


class TamilNaduEntityExtractor:
    """
    Extracts structured entities from Tamil Nadu land deed documents.
    Supports both English and Tamil patterns.
    """
    
    # Tamil Nadu Districts
    TN_DISTRICTS = [
        'Ariyalur', 'Chengalpattu', 'Chennai', 'Coimbatore', 'Cuddalore',
        'Dharmapuri', 'Dindigul', 'Erode', 'Kallakurichi', 'Kancheepuram',
        'Kanyakumari', 'Karur', 'Krishnagiri', 'Madurai', 'Mayiladuthurai',
        'Nagapattinam', 'Namakkal', 'Nilgiris', 'Perambalur', 'Pudukkottai',
        'Ramanathapuram', 'Ranipet', 'Salem', 'Sivaganga', 'Tenkasi',
        'Thanjavur', 'Theni', 'Thoothukudi', 'Tiruchirappalli', 'Tirunelveli',
        'Tirupathur', 'Tiruppur', 'Tiruvallur', 'Tiruvannamalai', 'Tiruvarur',
        'Vellore', 'Viluppuram', 'Virudhunagar'
    ]
    
    # Regex patterns for Tamil Nadu land deed fields
    PATTERNS = {
        # Deed type
        'deed_type': [
            r'(SALE\s*DEED|விற்பனை\s*பத்திரம்)',
            r'(GIFT\s*DEED|SETTLEMENT\s*DEED|தான\s*பத்திரம்)',
            r'(PARTITION\s*DEED|பாகப்பிரிவினை\s*பத்திரம்)',
            r'(RELEASE\s*DEED|விடுதலை\s*பத்திரம்)',
            r'(MORTGAGE\s*DEED|அடமான\s*பத்திரம்)',
        ],
        
        # Party patterns (Vendor/Vendee) - Comprehensive Indian deed patterns
        'vendor': [
            # Pattern: "BY \n Smt. NAME D/o FATHER ... hereinafter called the SELLER"
            r'(?:^|\n)\s*BY\s*\n?\s*((?:Smt\.|Sri\.|Shri\.|Thiru\.|Thirumathi\.|Mr\.|Mrs\.|Ms\.)\s*[A-Z][A-Za-z\.\s]+)',
            # Pattern: Name followed by hereinafter SELLER/VENDOR
            r'((?:Smt\.|Sri\.|Shri\.|Thiru\.|Thirumathi\.|Mr\.|Mrs\.|Ms\.)\s*[A-Z][A-Za-z\s\.]+?)(?:\s*(?:D/[Oo]|S/[Oo]|W/[Oo]|daughter|son|wife).+?)?(?:\s*,?\s*(?:\()?hereinafter\s+(?:called\s+)?(?:the\s+)?(?:")?(?:SELLER|VENDOR|EXECUTANT))',
            # Explicit label patterns
            r'(?:VENDOR|SELLER|EXECUTANT)[:\s]+([A-Za-z][A-Za-z\s\.\,]+?)(?=,?\s*(?:S/[Oo]|D/[Oo]|W/[Oo]|aged|age|residing|VENDEE|hereinafter|$))',
            r'(?:FIRST\s*PARTY)[:\s]+([A-Za-z][A-Za-z\s\.]+?)(?=,)',
            # Name with relationship before SELLER keyword
            r'([A-Za-z][A-Za-z\s\.]+?)\s+(?:S/[Oo]|D/[Oo]|W/[Oo])\s+[A-Za-z\s\.]+.*?(?:hereinafter|SELLER|VENDOR)',
        ],
        'vendee': [
            # Pattern: "IN FAVOUR OF \n Sri. NAME S/o FATHER"
            r'IN\s+FAVOUR\s+OF\s*\n?\s*((?:Smt\.|Sri\.|Shri\.|Thiru\.|Thirumathi\.|Mr\.|Mrs\.|Ms\.)\s*[A-Z][A-Za-z\.\s]+)',
            # Pattern: Name followed by hereinafter BUYER/VENDEE/PURCHASER
            r'((?:Smt\.|Sri\.|Shri\.|Thiru\.|Thirumathi\.|Mr\.|Mrs\.|Ms\.)\s*[A-Z][A-Za-z\s\.]+?)(?:\s*(?:D/[Oo]|S/[Oo]|W/[Oo]|daughter|son|wife).+?)?(?:\s*,?\s*(?:\()?hereinafter\s+(?:called\s+)?(?:the\s+)?(?:")?(?:BUYER|VENDEE|PURCHASER))',
            # Explicit label patterns
            r'(?:VENDEE|BUYER|PURCHASER|CLAIMANT)[:\s]+([A-Za-z][A-Za-z\s\.]+?)(?=,?\s*(?:S/[Oo]|D/[Oo]|W/[Oo]|aged|age|residing|hereinafter|$))',
            r'(?:SECOND\s*PARTY)[:\s]+([A-Za-z][A-Za-z\s\.]+?)(?=,)',
            # Name with relationship before BUYER keyword
            r'([A-Za-z][A-Za-z\s\.]+?)\s+(?:S/[Oo]|D/[Oo]|W/[Oo])\s+[A-Za-z\s\.]+.*?(?:hereinafter|BUYER|VENDEE|PURCHASER)',
        ],
        'father_name': [
            # Standard relationship patterns (case insensitive)
            r'(?:S/[Oo]|D/[Oo]|W/[Oo]|SON\s*OF|DAUGHTER\s*OF|WIFE\s*OF|s/o|d/o|w/o)[.\:\s]*([A-Z][A-Za-z\s\.]+?)(?=,|\n|aged|age|residing|Occupation|$)',
            r'(?:மகன்|மகள்)[.\:\s]*([A-Za-z\s\.]+?)(?=,|$)',
        ],
        
        # ID patterns
        'aadhaar': [
            r'(?:AADHAAR|AADHAR|UID|ஆதார்)[:\s#]*(\d{4}[\s\-]?\d{4}[\s\-]?\d{4})',
            r'(\d{4}[\s\-]\d{4}[\s\-]\d{4})',
        ],
        'pan': [
            r'(?:PAN|பான்)[:\s#]*([A-Z]{5}\d{4}[A-Z])',
            r'\b([A-Z]{5}\d{4}[A-Z])\b',
        ],
        
        # Location patterns (Tamil Nadu specific)
        'district': [
            r'(?:DISTRICT|மாவட்டம்)[:\s]+([A-Za-z]+(?:\s+[A-Za-z]+)?)',
            r'([A-Za-z]+)\s+(?:DISTRICT|மாவட்டம்)',
        ],
        'taluk': [
            r'(?:TALUK|TALUKA|TEHSIL|தாலுகா|வட்டம்)[:\s]+([A-Za-z]+(?:\s+[A-Za-z]+)?)',
            r'([A-Za-z]+)\s+(?:TALUK|தாலுகா)',
        ],
        'village': [
            r'(?:VILLAGE|REVENUE\s*VILLAGE|கிராமம்)[:\s]+([A-Za-z]+(?:\s+[A-Za-z]+)?)',
            r'(?:in|of|at)\s+([A-Za-z]+)\s+(?:VILLAGE|கிராமம்)',
        ],
        
        # Survey and Patta numbers
        'survey_number': [
            r'(?:SURVEY\s*(?:NO\.?|NUMBER)|S\.?F\.?\s*NO\.?|சர்வே\s*எண்)[:\s]*(\d+[\d/\-A-Za-z]*)',
            r'S\.?\s*NO\.?[:\s]*(\d+[\d/\-A-Za-z]*)',
            r'(?:OLD\s*)?S\.?F\.?\s*NO\.?\s*[:.]?\s*(\d+[\d/\-A-Za-z]*)',
        ],
        'subdivision_number': [
            r'(?:SUB[\-\s]*DIVISION|SUBDIVISION\s*NO\.?|உட்பிரிவு)[:\s]*(\d+[\d/\-A-Za-z]*)',
            r'(\d+/\d+[A-Za-z]*)',  # Pattern like 123/4A
        ],
        'patta_number': [
            r'(?:PATTA\s*(?:NO\.?|NUMBER)|OLD\s*PATTA|NEW\s*PATTA|பட்டா\s*எண்)[:\s]*(\d+)',
        ],
        
        # Land extent patterns (various units)
        'land_extent': [
            r'(\d+[\d.,]*)\s*(?:HECTARES?|ஹெக்டேர்)',
            r'(\d+[\d.,]*)\s*(?:ACRES?|ஏக்கர்)',
            r'(\d+[\d.,]*)\s*(?:CENTS?|சென்ட்)',
            r'(\d+[\d.,]*)\s*(?:SQUARE\s*(?:FEET|FT\.?|METERS?)|SQ\.?\s*(?:FT\.?|M\.?)|சதுர\s*அடி)',
            r'(\d+[\d.,]*)\s*(?:GUNTAS?|குண்டா)',
            r'(\d+[\d.,]*)\s*(?:ARES?|CENTIARES?)',
            r'(?:EXTENT|AREA|பரப்பு)[:\s]+(\d+[\d.,\s\-]+(?:hectare|acre|cent|sq|சதுர|ஏக்கர்)[a-z\.]*)',
        ],
        
        # Land type
        'land_type': [
            r'(NANJAI|நன்செய்|WET\s*LAND)',
            r'(PUNJAI|புன்செய்|DRY\s*LAND)',
            r'(MANAVARI|மானாவாரி|RAIN[\-\s]*FED)',
            r'(GARDEN\s*LAND|தோட்டநிலம்)',
            r'(RESIDENTIAL|குடியிருப்பு)',
            r'(AGRICULTURAL|விவசாய\s*நிலம்)',
            r'(COMMERCIAL|வணிக\s*நிலம்)',
        ],
        
        # Boundaries
        'boundary_north': [
            r'(?:NORTH|வடக்கு)[:\s\-]+([^,;]+?)(?=,|;|SOUTH|EAST|WEST|தெற்கு|கிழக்கு|மேற்கு|$)',
        ],
        'boundary_south': [
            r'(?:SOUTH|தெற்கு)[:\s\-]+([^,;]+?)(?=,|;|NORTH|EAST|WEST|வடக்கு|கிழக்கு|மேற்கு|$)',
        ],
        'boundary_east': [
            r'(?:EAST|கிழக்கு)[:\s\-]+([^,;]+?)(?=,|;|NORTH|SOUTH|WEST|வடக்கு|தெற்கு|மேற்கு|$)',
        ],
        'boundary_west': [
            r'(?:WEST|மேற்கு)[:\s\-]+([^,;]+?)(?=,|;|NORTH|SOUTH|EAST|வடக்கு|தெற்கு|கிழக்கு|$)',
        ],
        
        # Money patterns (Indian Rupees)
        'consideration': [
            r'(?:SALE\s*CONSIDERATION|CONSIDERATION|விற்பனை\s*தொகை|தொகை)[:\s]*(?:RS\.?|₹)?\s*([\d,]+(?:\.\d{2})?)',
            r'(?:RS\.?|₹|RUPEES?)\s*([\d,]+(?:\.\d{2})?)',
            r'(?:SUM\s*OF)[:\s]*(?:RS\.?|₹)?\s*([\d,]+)',
        ],
        'market_value': [
            r'(?:MARKET\s*VALUE|GUIDELINE\s*VALUE|சந்தை\s*மதிப்பு)[:\s]*(?:RS\.?|₹)?\s*([\d,]+)',
        ],
        'stamp_duty': [
            r'(?:STAMP\s*DUTY|முத்திரை\s*கட்டணம்)[:\s]*(?:RS\.?|₹)?\s*([\d,]+)',
        ],
        'registration_fee': [
            r'(?:REGISTRATION\s*FEE|பதிவு\s*கட்டணம்)[:\s]*(?:RS\.?|₹)?\s*([\d,]+)',
        ],
        
        # Dates
        'date': [
            r'(?:DATED?|EXECUTED|MADE|நாள்)[:\s]+(\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{2,4})',
            r'(?:DATED?|EXECUTION\s*DATE)[:\s]+(\d{1,2})[^\d]+(\w+)[^\d]+(\d{4})',
            r'(\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{2,4})',
        ],
        'registration_date': [
            r'(?:REGISTERED?|REGISTRATION\s*DATE|பதிவு\s*தேதி)[:\s]+(\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{2,4})',
        ],
        
        # Registration details
        'document_number': [
            r'(?:DOCUMENT\s*(?:NO\.?|NUMBER)|DOC\.?\s*NO\.?|ஆவண\s*எண்)[:\s]*(\d+(?:[\/\-]\d+)?)',
        ],
        'sub_registrar': [
            r'(?:SUB[\-\s]*REGISTRAR(?:\s*OFFICE)?|SRO|உதவி\s*பதிவாளர்)[:\s]+([A-Za-z\s]+?)(?=,|\.|DISTRICT|$)',
        ],
        'book_volume': [
            r'(?:BOOK|VOLUME|புத்தகம்)\s*(?:NO\.?)?[:\s]*(\d+)',
        ],
        'page_number': [
            r'(?:PAGE|PAGES|பக்கம்)\s*(?:NO\.?)?[:\s]*(\d+(?:\s*(?:TO|to|-)?\s*\d+)?)',
        ],
        
        # Encumbrance Certificate
        'ec_number': [
            r'(?:E\.?C\.?\s*(?:NO\.?|NUMBER)?|ENCUMBRANCE\s*CERTIFICATE)[:\s]*([A-Z0-9\/\-]+)',
        ],
        
        # Address pattern
        'address': [
            r'(?:residing\s+at|address|முகவரி)[:\s]+([^,]+(?:,[^,]+){1,4})',
            r'(\d+[A-Za-z]?[\s,]+[A-Za-z\s]+(?:STREET|ST|ROAD|RD|NAGAR|COLONY|LAYOUT|நகர்|தெரு)[\w\s,\-]+(?:\d{6})?)',
        ],
    }
    
    def __init__(self):
        self.compiled_patterns = {}
        for field, patterns in self.PATTERNS.items():
            self.compiled_patterns[field] = [
                re.compile(p, re.IGNORECASE | re.DOTALL) 
                for p in patterns
            ]
    
    def _find_match(self, text: str, field: str) -> Optional[ExtractionResult]:
        """Find the best match for a field in text."""
        patterns = self.compiled_patterns.get(field, [])
        
        for i, pattern in enumerate(patterns):
            matches = pattern.findall(text)
            if matches:
                match = matches[0]
                if isinstance(match, tuple):
                    match = ' '.join(m for m in match if m)
                
                match = self._clean_text(match)
                if match:
                    confidence = 0.9 - (i * 0.1)
                    return ExtractionResult(
                        value=match,
                        confidence=max(0.5, confidence),
                        source_text=match[:100]
                    )
        
        return None
    
    def _find_district(self, text: str) -> Optional[ExtractionResult]:
        """Find Tamil Nadu district from known list."""
        text_upper = text.upper()
        for district in self.TN_DISTRICTS:
            if district.upper() in text_upper:
                return ExtractionResult(
                    value=district,
                    confidence=0.95,
                    source_text=district
                )
        return self._find_match(text, 'district')
    
    def _clean_text(self, text: str) -> str:
        """Clean extracted text."""
        if not text:
            return ""
        text = ' '.join(text.split())
        text = text.strip(' ,.:;')
        return text
    
    def _parse_date(self, text: str) -> Optional[str]:
        """Parse date string to ISO format."""
        try:
            parsed = date_parser.parse(text, fuzzy=True, dayfirst=True)
            return parsed.strftime('%Y-%m-%d')
        except:
            return text
    
    def _parse_money(self, text: str) -> Optional[str]:
        """Parse money string to formatted rupees."""
        try:
            cleaned = re.sub(r'[^\d.]', '', text.replace(',', ''))
            value = float(cleaned)
            return f"₹{value:,.2f}"
        except:
            return text
    
    def extract(self, text: str) -> TamilNaduDeedData:
        """
        Extract all land deed entities from text using hybrid regex + BERT NER.
        Returns structured TamilNaduDeedData object.
        """
        data = TamilNaduDeedData()
        
        # --- BERT NER Extraction (ML Layer) ---
        bert_results = None
        if BERT_AVAILABLE:
            try:
                bert_extractor = BertNerExtractor()
                bert_results = bert_extractor.extract(text)
                logger.info(f"BERT NER found {bert_results.get('entity_count', 0)} entities")
            except Exception as e:
                logger.warning(f"BERT NER failed, falling back to regex: {e}")
        
        # Deed type
        deed_type = self._find_match(text, 'deed_type')
        if deed_type:
            data.deed_type = deed_type
        
        # --- Contextual Party Extraction ---
        # Try to split text into seller and buyer sections
        seller_section = ""
        buyer_section = ""
        
        # Look for "IN FAVOUR OF" to split sections
        favour_match = re.search(r'IN\s+FAVOUR\s+OF', text, re.IGNORECASE)
        if favour_match:
            seller_section = text[:favour_match.start()]
            buyer_section = text[favour_match.start():]
        else:
            # Fallback: try to find VENDEE/BUYER marker
            vendee_marker = re.search(r'(?:VENDEE|BUYER|PURCHASER|SECOND\s*PARTY)', text, re.IGNORECASE)
            if vendee_marker:
                seller_section = text[:vendee_marker.start()]
                buyer_section = text[vendee_marker.start():]
            else:
                seller_section = text
                buyer_section = text
        
        # Extract vendor from seller section (regex first)
        vendor = self._find_match(seller_section, 'vendor')
        if vendor:
            data.vendor_name = vendor
            # Extract father name from seller section
            father = self._find_match(seller_section, 'father_name')
            if father:
                data.vendor_father_name = father
        elif bert_results and bert_results.get('vendor_name'):
            # BERT NER fallback for vendor
            data.vendor_name = ExtractionResult(
                value=bert_results['vendor_name'],
                confidence=0.80,
                source_text=f"[BERT-NER] {bert_results['vendor_name']}"
            )
            logger.info(f"Used BERT NER for vendor: {bert_results['vendor_name']}")
        
        # Extract vendee from buyer section (regex first)
        vendee = self._find_match(buyer_section, 'vendee')
        if vendee:
            data.vendee_name = vendee
            # Extract father name from buyer section
            father = self._find_match(buyer_section, 'father_name')
            if father:
                data.vendee_father_name = father
        elif bert_results and bert_results.get('vendee_name'):
            # BERT NER fallback for vendee
            data.vendee_name = ExtractionResult(
                value=bert_results['vendee_name'],
                confidence=0.80,
                source_text=f"[BERT-NER] {bert_results['vendee_name']}"
            )
            logger.info(f"Used BERT NER for vendee: {bert_results['vendee_name']}")
        
        # IDs - try to assign to correct party based on position
        aadhaar_matches = re.findall(r'(?:AADHAAR|AADHAR|UID|ஆதார்)[:\s#]*(\d{4}[\s\-]?\d{4}[\s\-]?\d{4})|(\d{4}[\s\-]\d{4}[\s\-]\d{4})', text, re.IGNORECASE)
        if aadhaar_matches:
            # First Aadhaar goes to vendor
            first_aadhaar = aadhaar_matches[0][0] or aadhaar_matches[0][1]
            if first_aadhaar:
                data.vendor_aadhaar = ExtractionResult(value=first_aadhaar.replace(' ', ' ').strip(), confidence=0.85, source_text=first_aadhaar)
            # Second Aadhaar (if exists) goes to vendee
            if len(aadhaar_matches) > 1:
                second_aadhaar = aadhaar_matches[1][0] or aadhaar_matches[1][1]
                if second_aadhaar:
                    data.vendee_aadhaar = ExtractionResult(value=second_aadhaar.replace(' ', ' ').strip(), confidence=0.85, source_text=second_aadhaar)
        
        pan = self._find_match(text, 'pan')
        if pan:
            data.vendor_pan = pan
        
        # Location (regex first, BERT fallback)
        data.district = self._find_district(text)
        if not data.district and bert_results and bert_results.get('district'):
            data.district = ExtractionResult(
                value=bert_results['district'],
                confidence=0.75,
                source_text=f"[BERT-NER] {bert_results['district']}"
            )
        
        taluk = self._find_match(text, 'taluk')
        if taluk:
            data.taluk = taluk
        
        village = self._find_match(text, 'village')
        if village:
            data.village = village
        
        # Survey/Patta
        survey = self._find_match(text, 'survey_number')
        if survey:
            data.survey_number = survey
        
        subdiv = self._find_match(text, 'subdivision_number')
        if subdiv:
            data.subdivision_number = subdiv
        
        patta = self._find_match(text, 'patta_number')
        if patta:
            data.patta_number = patta
        
        # Land details
        extent = self._find_match(text, 'land_extent')
        if extent:
            data.land_extent = extent
        
        land_type = self._find_match(text, 'land_type')
        if land_type:
            data.land_type = land_type
        
        # Boundaries
        data.boundaries_north = self._find_match(text, 'boundary_north')
        data.boundaries_south = self._find_match(text, 'boundary_south')
        data.boundaries_east = self._find_match(text, 'boundary_east')
        data.boundaries_west = self._find_match(text, 'boundary_west')
        
        # Transaction
        consideration = self._find_match(text, 'consideration')
        if consideration:
            parsed = self._parse_money(consideration.value)
            data.sale_consideration = ExtractionResult(
                value=parsed,
                confidence=consideration.confidence,
                source_text=consideration.source_text
            )
        
        market_val = self._find_match(text, 'market_value')
        if market_val:
            data.market_value = ExtractionResult(
                value=self._parse_money(market_val.value),
                confidence=market_val.confidence,
                source_text=market_val.source_text
            )
        
        stamp = self._find_match(text, 'stamp_duty')
        if stamp:
            data.stamp_duty = ExtractionResult(
                value=self._parse_money(stamp.value),
                confidence=stamp.confidence,
                source_text=stamp.source_text
            )
        
        # Dates
        exec_date = self._find_match(text, 'date')
        if exec_date:
            data.execution_date = ExtractionResult(
                value=self._parse_date(exec_date.value),
                confidence=exec_date.confidence,
                source_text=exec_date.source_text
            )
        
        reg_date = self._find_match(text, 'registration_date')
        if reg_date:
            data.registration_date = ExtractionResult(
                value=self._parse_date(reg_date.value),
                confidence=reg_date.confidence,
                source_text=reg_date.source_text
            )
        
        # Registration details
        doc_num = self._find_match(text, 'document_number')
        if doc_num:
            data.document_number = doc_num
        
        sro = self._find_match(text, 'sub_registrar')
        if sro:
            data.sub_registrar_office = sro
        
        book = self._find_match(text, 'book_volume')
        if book:
            data.book_number = book
        
        page = self._find_match(text, 'page_number')
        if page:
            data.page_number = page
        
        ec = self._find_match(text, 'ec_number')
        if ec:
            data.ec_number = ec
        
        address = self._find_match(text, 'address')
        if address:
            data.property_address = address
        
        return data
    
    def to_json(self, data: TamilNaduDeedData, raw_text: str = "") -> Dict[str, Any]:
        """Convert TamilNaduDeedData to JSON-serializable dict."""
        def extract_value(result: Optional[ExtractionResult]) -> Any:
            return result.value if result else None
        
        def extract_confidence(result: Optional[ExtractionResult]) -> float:
            return result.confidence if result else 0.0
        
        output = {
            "document_type": data.document_type,
            "deed_type": extract_value(data.deed_type),
            "extracted_data": {
                "vendor": {
                    "name": extract_value(data.vendor_name),
                    "father_name": extract_value(data.vendor_father_name),
                    "address": extract_value(data.vendor_address),
                    "aadhaar": extract_value(data.vendor_aadhaar),
                    "pan": extract_value(data.vendor_pan)
                },
                "vendee": {
                    "name": extract_value(data.vendee_name),
                    "father_name": extract_value(data.vendee_father_name),
                    "address": extract_value(data.vendee_address),
                    "aadhaar": extract_value(data.vendee_aadhaar),
                    "pan": extract_value(data.vendee_pan)
                },
                "property": {
                    "district": extract_value(data.district),
                    "taluk": extract_value(data.taluk),
                    "village": extract_value(data.village),
                    "survey_number": extract_value(data.survey_number),
                    "subdivision_number": extract_value(data.subdivision_number),
                    "patta_number": extract_value(data.patta_number),
                    "land_extent": extract_value(data.land_extent),
                    "land_type": extract_value(data.land_type),
                    "address": extract_value(data.property_address),
                    "boundaries": {
                        "north": extract_value(data.boundaries_north),
                        "south": extract_value(data.boundaries_south),
                        "east": extract_value(data.boundaries_east),
                        "west": extract_value(data.boundaries_west)
                    }
                },
                "transaction": {
                    "sale_consideration": extract_value(data.sale_consideration),
                    "market_value": extract_value(data.market_value),
                    "stamp_duty": extract_value(data.stamp_duty),
                    "registration_fee": extract_value(data.registration_fee)
                },
                "registration": {
                    "document_number": extract_value(data.document_number),
                    "execution_date": extract_value(data.execution_date),
                    "registration_date": extract_value(data.registration_date),
                    "sub_registrar_office": extract_value(data.sub_registrar_office),
                    "book_number": extract_value(data.book_number),
                    "page_number": extract_value(data.page_number),
                    "ec_number": extract_value(data.ec_number)
                }
            },
            "confidence_scores": {
                "vendor_name": extract_confidence(data.vendor_name),
                "vendee_name": extract_confidence(data.vendee_name),
                "district": extract_confidence(data.district),
                "taluk": extract_confidence(data.taluk),
                "village": extract_confidence(data.village),
                "survey_number": extract_confidence(data.survey_number),
                "patta_number": extract_confidence(data.patta_number),
                "sale_consideration": extract_confidence(data.sale_consideration),
                "execution_date": extract_confidence(data.execution_date),
                "registration_date": extract_confidence(data.registration_date)
            },
            "raw_text": raw_text
        }
        
        # Calculate overall confidence
        confidences = [v for v in output["confidence_scores"].values() if v > 0]
        output["overall_confidence"] = sum(confidences) / len(confidences) if confidences else 0.0
        
        return output


# Alias for backward compatibility
EntityExtractor = TamilNaduEntityExtractor
