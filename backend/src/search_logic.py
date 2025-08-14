# This file contains the core search engine for patent data using TF-IDF vectorization
# It builds a searchable index from patent documents and provides ranking/search functionality

from sklearn.feature_extraction.text import TfidfVectorizer
import numpy as np
import time

# Normalize string by stripping whitespace
def _norm(s):
    return (s or "").strip()

# Convert patent data into searchable text chunks and metadata
# This function takes raw patent data and breaks it down into individual claims and paragraphs
# that can be searched and ranked by the search engine
# Returns:
# - patent_rows: list of patent metadata dicts
# - doc_texts: list of searchable text chunks
# - doc_meta: list of metadata for each chunk
# - pid_to_docidxs: mapping from patent ID to document indices
def build_corpus(patents):
    patent_rows = []
    doc_texts = []
    doc_meta = []
    
    for i, p in enumerate(patents):
        # Create unique patent ID
        pid = f"pat_{i}"
        
        # Extract patent metadata
        title = _norm(p.get("title"))
        abstract = _norm(p.get("abstract"))
        cpc = _norm(p.get("classification"))
        doc_number = _norm(p.get("doc_number"))
        
        # Get claims and paragraphs, filtering out empty ones
        claims = [t for t in (p.get("claims") or []) if _norm(t)]
        paras = [t for t in (p.get("detailed_description") or []) if _norm(t)]
        
        # Store patent-level metadata
        patent_rows.append({
            "pid": pid,
            "title": title,
            "abstract": abstract,
            "cpc": cpc,
            "doc_number": doc_number
        })
        
        # Add each claim as a searchable document
        for idx, txt in enumerate(claims):
            doc_texts.append(_norm(txt))
            doc_meta.append({
                "pid": pid,
                "unit": "claim",
                "unit_index": idx,
                "title": title,
                "cpc": cpc,
                "doc_number": doc_number
            })
        
        # Add each paragraph as a searchable document
        for idx, txt in enumerate(paras):
            doc_texts.append(_norm(txt))
            doc_meta.append({
                "pid": pid,
                "unit": "paragraph",
                "unit_index": idx,
                "title": title,
                "cpc": cpc,
                "doc_number": doc_number
            })
    
    # Build mapping from patent ID to document indices
    pid_to_docidxs = {}
    for i, m in enumerate(doc_meta):
        pid_to_docidxs.setdefault(m["pid"], []).append(i)
    
    return patent_rows, doc_texts, doc_meta, pid_to_docidxs

# Main search engine class with TF-IDF ranking and hybrid filtering
class Searcher:
    
    # Initialize searcher with document texts and metadata.
    # Builds TF-IDF index on initialization.
    def __init__(self, doc_texts, doc_meta):
        self.doc_texts = doc_texts
        self.doc_meta = doc_meta
        
        # Build TF-IDF vectorizer and transform documents
        print(f"Building TF-IDF index for {len(doc_texts)} documents...")
        self.vectorizer = TfidfVectorizer(
            min_df=1,  # Include terms that appear in at least 1 document
            max_features=60000,  # Limit vocabulary size
            stop_words='english',  # Remove common English stop words
            ngram_range=(1, 2)  # Include unigrams and bigrams
        )
        
        # Fit and transform the documents into TF-IDF matrix
        self.tfidf_matrix = self.vectorizer.fit_transform(doc_texts)
        print(f"TF-IDF index built with vocabulary size: {len(self.vectorizer.vocabulary_)}")
    
    # Case-insensitive substring search
    def _contains(self, haystack, needle):
        return not needle or (needle.lower() in (haystack or "").lower())
    
    # Apply metadata filters to get allowed patent IDs.
    # 
    # Args:
    #     filters: dict with optional keys:
    #      - cpc_prefix: CPC classification prefix (e.g., "B60B")
    #      - keyword_in_title: keyword that must appear in title
    #      - keyword_in_abstract: keyword that must appear in abstract
    #      - exact_title: exact title match (overrides other filters)
    #     patent_rows: list of patent metadata dicts
    #         
    # Returns:
    #     set of allowed patent IDs
    def filter_pids(self, filters, patent_rows):
        if not filters:
            return {r["pid"] for r in patent_rows}
        
        # Extract filter values
        cpc_prefix = (filters.get("cpc_prefix") or "").strip()
        keyword_title = (filters.get("keyword_in_title") or "").strip()
        keyword_abstract = (filters.get("keyword_in_abstract") or "").strip()
        exact_title = (filters.get("exact_title") or "").strip().lower()
        
        allowed_pids = []
        
        for row in patent_rows:
            # If exact title is specified, it overrides all other filters
            if exact_title:
                if row["title"].strip().lower() == exact_title:
                    allowed_pids.append(row["pid"])
            else:
                # Apply all other filters (all must match)
                if cpc_prefix and not row["cpc"].startswith(cpc_prefix):
                    continue
                if keyword_title and not self._contains(row["title"], keyword_title):
                    continue
                if keyword_abstract and not self._contains(row["abstract"], keyword_abstract):
                    continue
                allowed_pids.append(row["pid"])
        
        return set(allowed_pids)
    
    # Rank documents by TF-IDF similarity to query.
    # 
    # Args:
    #   query: search query string
    #   top_k: number of top results to return
    #   return_unit: "claim", "paragraph", or "any"
    #   allowed_idxs: list of allowed document indices (for filtering)
    #         
    # Returns:
    #   list of result dicts with score, text, and metadata
    def _rank(self, query, top_k, return_unit, allowed_idxs=None):
        # Transform query into TF-IDF vector
        query_vector = self.vectorizer.transform([query or ""])
        
        # Compute cosine similarity between query and all documents
        similarities = (self.tfidf_matrix @ query_vector.T).toarray().ravel()
        
        # Apply filtering mask if specified
        if allowed_idxs is not None:
            mask = np.full(self.tfidf_matrix.shape[0], -np.inf)
            mask[allowed_idxs] = 0.0
            similarities = similarities + mask
        
        # Sort by similarity score (descending)
        sorted_indices = np.argsort(-similarities)
        
        results = []
        for idx in sorted_indices:
            # Stop if score is too low
            if similarities[idx] <= 0:
                break
            
            # Get metadata for this document
            meta = self.doc_meta[idx]
            
            # Filter by unit type if specified
            if return_unit != "any" and meta["unit"] != return_unit:
                continue
            
            # Add result with all metadata
            results.append({
                "pid": meta["pid"],
                "doc_number": meta["doc_number"],
                "title": meta["title"],
                "cpc": meta["cpc"],
                "unit": meta["unit"],
                "unit_index": meta["unit_index"],
                "score": float(similarities[idx]),
                "text": self.doc_texts[idx],
                "full_text": self.doc_texts[idx]  # Full text for modal display
            })
            
            # Stop when we have enough results
            if len(results) >= top_k:
                break
        
        return results
    
    # Run search twice to measure performance with and without filters.
    # 
    # Args:
    #   query: search query string
    #   top_k: number of top results to return
    #   return_unit: "claim", "paragraph", or "any"
    #   allowed_idxs: list of allowed document indices (for hybrid search)
    #         
    # Returns:
    #   dict with timing_ms and results
    def run_dual(self, query, top_k, return_unit, allowed_idxs):
        # Time the base search (no filters)
        start_time = time.perf_counter()
        _ = self._rank(query, top_k, return_unit, None)
        base_time_ms = (time.perf_counter() - start_time) * 1000
        
        # Time the hybrid search (with filters)
        start_time = time.perf_counter()
        hybrid_results = self._rank(query, top_k, return_unit, allowed_idxs)
        hybrid_time_ms = (time.perf_counter() - start_time) * 1000
        
        return {
            "timing_ms": {
                "no_filters": round(base_time_ms, 2),
                "hybrid": round(hybrid_time_ms, 2)
            },
            "results": hybrid_results
        }