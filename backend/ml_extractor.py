"""
BERT-based Named Entity Recognition for Land Deed Documents
Uses HuggingFace Transformers for ML-powered entity extraction.
"""

import logging
from typing import Dict, List, Optional, Any
from dataclasses import dataclass

logger = logging.getLogger(__name__)

# Lazy loading to avoid slow startup
_ner_pipeline = None
_model_loaded = False


@dataclass
class BertEntity:
    """Represents an entity extracted by BERT NER."""
    text: str
    label: str  # PER, ORG, LOC, MISC, MONEY, DATE
    score: float
    start: int
    end: int


def get_ner_pipeline():
    """
    Lazy-load the BERT NER pipeline.
    Uses dslim/bert-base-NER which is optimized for named entity recognition.
    """
    global _ner_pipeline, _model_loaded
    
    if _model_loaded:
        return _ner_pipeline
    
    try:
        from transformers import pipeline, AutoTokenizer, AutoModelForTokenClassification
        
        logger.info("Loading BERT NER model (first time may take a moment)...")
        
        # Use a well-tested NER model
        model_name = "dslim/bert-base-NER"
        
        # Load with explicit tokenizer settings for better performance
        tokenizer = AutoTokenizer.from_pretrained(model_name)
        model = AutoModelForTokenClassification.from_pretrained(model_name)
        
        _ner_pipeline = pipeline(
            "ner",
            model=model,
            tokenizer=tokenizer,
            aggregation_strategy="simple",  # Merge B-PER I-PER into single entity
            device=-1  # CPU (use 0 for GPU if available)
        )
        
        _model_loaded = True
        logger.info("BERT NER model loaded successfully")
        return _ner_pipeline
        
    except Exception as e:
        logger.error(f"Failed to load BERT NER model: {e}")
        _model_loaded = True  # Don't retry on failure
        return None


def extract_entities_bert(text: str) -> List[BertEntity]:
    """
    Extract named entities from text using BERT NER.
    
    Returns entities with labels:
    - PER: Person names
    - ORG: Organizations  
    - LOC: Locations
    - MISC: Miscellaneous entities
    """
    pipeline = get_ner_pipeline()
    
    if pipeline is None:
        logger.warning("BERT NER not available, returning empty results")
        return []
    
    try:
        # Truncate very long texts to avoid memory issues
        max_length = 5000
        if len(text) > max_length:
            text = text[:max_length]
        
        # Run NER pipeline
        results = pipeline(text)
        
        entities = []
        for item in results:
            entity = BertEntity(
                text=item.get('word', '').strip(),
                label=item.get('entity_group', 'UNKNOWN'),
                score=float(item.get('score', 0.0)),
                start=item.get('start', 0),
                end=item.get('end', 0)
            )
            # Filter out low-confidence and short entities
            if entity.score > 0.7 and len(entity.text) > 1:
                entities.append(entity)
        
        return entities
        
    except Exception as e:
        logger.error(f"BERT NER extraction failed: {e}")
        return []


def get_persons(entities: List[BertEntity]) -> List[str]:
    """Extract person names from BERT entities."""
    return [e.text for e in entities if e.label == "PER"]


def get_locations(entities: List[BertEntity]) -> List[str]:
    """Extract locations from BERT entities."""
    return [e.text for e in entities if e.label == "LOC"]


def get_organizations(entities: List[BertEntity]) -> List[str]:
    """Extract organizations from BERT entities."""
    return [e.text for e in entities if e.label == "ORG"]


class BertNerExtractor:
    """
    BERT-based NER extractor for land deed documents.
    Combines transformer-based NER with domain-specific post-processing.
    """
    
    def __init__(self):
        self.entities: List[BertEntity] = []
    
    def extract(self, text: str) -> Dict[str, Any]:
        """
        Extract entities using BERT NER and structure them for land deed processing.
        
        Returns a dictionary with:
        - persons: List of detected person names
        - locations: List of detected locations
        - organizations: List of detected organizations
        - all_entities: Raw list of all entities with scores
        """
        self.entities = extract_entities_bert(text)
        
        persons = get_persons(self.entities)
        locations = get_locations(self.entities)
        organizations = get_organizations(self.entities)
        
        # Attempt to identify vendor/vendee from persons list
        # First person is often the vendor, subsequent ones may be vendee
        vendor_name = None
        vendee_name = None
        
        if len(persons) >= 1:
            vendor_name = persons[0]
        if len(persons) >= 2:
            vendee_name = persons[1]
        
        # Get the best location match for district
        district = locations[0] if locations else None
        
        return {
            "vendor_name": vendor_name,
            "vendee_name": vendee_name,
            "district": district,
            "persons": persons,
            "locations": locations,
            "organizations": organizations,
            "all_entities": [
                {
                    "text": e.text,
                    "label": e.label,
                    "confidence": round(e.score, 3)
                }
                for e in self.entities
            ],
            "ml_model": "dslim/bert-base-NER",
            "entity_count": len(self.entities)
        }


# Pre-initialize on module load (optional - can be deferred)
def warmup_model():
    """Pre-load the model to avoid first-request latency."""
    logger.info("Warming up BERT NER model...")
    get_ner_pipeline()


# Test function
if __name__ == "__main__":
    test_text = """
    THIS DEED OF SALE is made and executed on this 15th day of January 2024
    BY
    Smt. ARTHI KANNAN D/o V.KANNAN W/o HARISH ANANTHANARAYANAN
    Age: 43 years, Occupation: Private Bank Employee
    residing at 199 SARASWATHI RAMAKRISHNAN ST, JANAKI NAGAR, VALASARAVAKKAM,
    CHENNAI 600 087, TAMIL NADU
    (Aadhaar No. 4506 2193 1467)
    hereinafter called the "SELLER"
    
    IN FAVOUR OF
    Sri. B. RAVIKUMAR DAVID S/o BONNIE
    Age: 65 years
    residing at 45 GANDHI ROAD, COIMBATORE
    hereinafter called the "BUYER"
    
    Sale Consideration: Rs. 5,00,000
    """
    
    extractor = BertNerExtractor()
    result = extractor.extract(test_text)
    
    print("\n=== BERT NER Results ===")
    print(f"Vendor: {result['vendor_name']}")
    print(f"Vendee: {result['vendee_name']}")
    print(f"District: {result['district']}")
    print(f"\nAll Persons: {result['persons']}")
    print(f"All Locations: {result['locations']}")
    print(f"\nTotal Entities: {result['entity_count']}")
    print(f"Model: {result['ml_model']}")
