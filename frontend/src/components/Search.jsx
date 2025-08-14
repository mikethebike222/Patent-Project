import { useState, forwardRef, useImperativeHandle } from "react"
import "./Search.css"
import ResultFrame from "./ResultFrame"

/**
 * The goal of this Component is to display the Search Bar as well as the Results from the Engine
 * and uses forwardRef to pass the handleSearch function to the parent component
 * @returns The component
 */
const Search = forwardRef(({ user, onSearchFromHistory }, ref) => {
    // Track user input using useState
    const [userInput, updateInput] = useState('')
    
    // Update the results Each time
    const [results, setResults] = useState([])
    
    // Display loading icon inbetween time between search and results
    const [loading, setLoading] = useState(false)
    
    // Toggle for showing/hiding specifications dropdown
    const [showSpecifications, setShowSpecifications] = useState(false)
    
    // Hybrid search filter values
    const [specifications, setSpecifications] = useState({
        classificationCode: '',
        titleKeywords: '',
        abstractKeywords: '',
        exactTitle: ''
    })
    
    // Displays the search time and if specifications were used
    const [searchMetrics, setSearchMetrics] = useState({
        lastSearchTime: null,
        withSpecifications: false
    })
    
    // Search History state
    const [selectedResult, setSelectedResult] = useState(null)
    const [isFrameOpen, setIsFrameOpen] = useState(false)
    
    // Check if any specifications are active
    const hasSpecifications = Object.values(specifications).some(value => value !== '');
    
    const handleSearch = async (searchData = null) => {
        // Compute query and filters from either history item or current state
        const query = (searchData && searchData.query) ? searchData.query : userInput;
        const specs = (searchData && searchData.filters) ? searchData.filters : (hasSpecifications ? specifications : {});

        // Early exit if nothing to search (no text and no exact title)
        if (!query.trim() && !(specs && specs.exact_title) && !specifications.exactTitle) {
            return;
        }

        setLoading(true)
        const startTime = performance.now()

        try {
            // Prepare the request body
            const requestBody = {
                query: query || "",
                top_k: 20,
                return: "any",
                filters: {}
            };

            // Prefer filters from history if provided; otherwise, build from current specifications
            if (searchData && searchData.filters) {
                requestBody.filters = searchData.filters;
            } else if (hasSpecifications) {
                if (specifications.classificationCode) {
                    requestBody.filters.cpc_prefix = specifications.classificationCode;
                }                if (specifications.titleKeywords) {
                    requestBody.filters.keyword_in_title = specifications.titleKeywords;
                }
                if (specifications.abstractKeywords) {
                    requestBody.filters.keyword_in_abstract = specifications.abstractKeywords;
                }
                if (specifications.exactTitle) {
                    requestBody.filters.exact_title = specifications.exactTitle;
                }
            }

            // Update the input field to reflect history query when applicable
            if (searchData && searchData.query) {
                updateInput(searchData.query);
            }
            
            // Call the Flask API
            let response = await fetch('/search', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                credentials: 'include',
                body: JSON.stringify(requestBody)
            });

            if (!response.ok) {
                // Fallback to absolute URL in case dev proxy isn't active
                response = await fetch('http://localhost:8081/search', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                    },
                    credentials: 'include',
                    body: JSON.stringify(requestBody)
                });
            }

            const data = await response.json()
            
            // Update search metrics
            setSearchMetrics({
                lastSearchTime: data.timing_ms.hybrid || data.timing_ms.no_filters,
                withSpecifications: hasSpecifications
            })
            
            // Transform results to match your React component's expected format
            const transformedResults = data.results.map(result => ({
                id: result.doc_number,
                title: result.title,
                abstract: result.text.substring(0, 300) + '...',
                full_text: result.full_text || result.text, // Full text for frame
                classification: result.cpc,
                claims_count: result.unit === 'claim' ? 1 : 0,
                relevance_score: result.score,
                date: '2024',
                unit: result.unit,
                unit_index: result.unit_index
            }));
            
            setResults(transformedResults)
            
            console.log(`Search completed: ${data.timing_ms.hybrid}ms (hybrid), ${data.timing_ms.no_filters}ms (no filters)`)
            
        } catch (error) {
            console.error('Search failed:', error)
            setResults([])
        } finally {
            setLoading(false)
        }
    };

    // Expose handleSearch to parent component
    useImperativeHandle(ref, () => ({
        handleSearch: (searchData) => handleSearch(searchData)
    }));
    
    // Handle specification changes
    const handleSpecificationChange = (specName, value) => {
        setSpecifications(prev => ({
            ...prev,
            [specName]: value
        }))
    }
    

    
    return (
        <div className="search-container">

            <div className="search-wrapper">
                <div className="search-inner">
                    <input
                        type="text"
                        className="search-input"
                        value={userInput}
                        onChange={(e) => updateInput(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                        placeholder="Search patents..."/>
                    
                    <button
                        className={`more-button ${showSpecifications ? 'active' : ''}`}
                        onClick={() => setShowSpecifications(!showSpecifications)}>
                        <span className={`more-button-arrow ${showSpecifications ? 'rotated' : ''}`}>
                            ▶
                        </span>
                        More Specifications
                        {hasSpecifications && (
                            <span className="spec-badge">
                                {Object.values(specifications).filter(v => v).length}
                            </span>
                        )}
                    </button>
                    
                    <button
                        type="button"
                        className="search-button"
                        onClick={() => handleSearch()}
                        disabled={loading}
                        aria-label="Run search">
                        {loading ? (
                            <>
                                <span className="loading-spinner"></span>
                                Searching
                            </>
                        ) : (
                            <>
                                <svg className="search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                    <circle cx="11" cy="11" r="8"></circle>
                                    <path d="m21 21-4.35-4.35"></path>
                                </svg>
                                Search
                            </>
                        )}
                    </button>
                </div>
                
                {showSpecifications && (
                    <div className="specifications-dropdown">
                        <div className="specification-field">
                            <label className="specification-label">
                                Classification Code
                            </label>
                            <input
                                type="text"
                                className="specification-input"
                                value={specifications.classificationCode}
                                onChange={(e) => handleSpecificationChange('classificationCode', e.target.value)}
                                placeholder="B60B"/>
                        </div>
                        
                        <div className="specification-field">
                            <label className="specification-label">
                                Title Keywords (comma-separated)
                            </label>
                            <input
                                type="text"
                                className="specification-input"
                                value={specifications.titleKeywords}
                                onChange={(e) => handleSpecificationChange('titleKeywords', e.target.value)}
                                placeholder="wheel, tire, vehicle"/>
                        </div>
                        
                        <div className="specification-field">
                            <label className="specification-label">
                                Abstract Keywords (comma-separated)
                            </label>
                            <input
                                type="text"
                                className="specification-input"
                                value={specifications.abstractKeywords}
                                onChange={(e) => handleSpecificationChange('abstractKeywords', e.target.value)}
                                placeholder="apparatus, system, method"/>
                        </div>
                        
                        <div className="specification-field">
                            <label className="specification-label">
                                Exact Title Search
                            </label>
                            <input
                                type="text"
                                className="specification-input"
                                value={specifications.exactTitle}
                                onChange={(e) => handleSpecificationChange('exactTitle', e.target.value)}
                                placeholder="Enter exact title"/>
                        </div>
                    </div>
                )}
            </div>
            
            {searchMetrics.lastSearchTime && (
                <div className="performance-bar">
                    Search completed in <strong>{searchMetrics.lastSearchTime}ms</strong>
                    {' '}({searchMetrics.withSpecifications ? 'With specifications' : 'Standard search'})
                </div>
            )}
            
            {loading && (
                <div className="loading-state">
                    <div className="loading-state-text">Searching patents...</div>
                </div>
            )}
            
            <div className="results-container">
                {results.length > 0 ? (
                    <div>
                        {results.map((result, index) => (
                            <div 
                                key={index} 
                                className="result-item clickable"
                                onClick={() => {
                                    setSelectedResult(result)
                                    setIsFrameOpen(true)
                                }}>
                                <div className="result-header">
                                    <h3 className="result-title">{result.title}</h3>
                                    <div className="result-meta">
                                        <span className="result-id">Patent: {result.id}</span>
                                        <span className="result-classification">Class: {result.classification}</span>
                                        <span className="result-score">Score: {result.relevance_score?.toFixed(3) || 'N/A'}</span>
                                    </div>
                                </div>
                                <div className="result-content">
                                    <p className="result-abstract">{result.abstract}</p>
                                    <div className="result-details">
                                        <span className="result-unit">{result.unit} #{result.unit_index + 1}</span>
                                        <span className="result-date">{result.date}</span>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                ) : (
                    !loading && userInput && (
                        <div className="no-results">
                            No results found
                        </div>
                    )
                )}
            </div>
            
            <ResultFrame
                result={selectedResult}
                isOpen={isFrameOpen}
                onClose={() => {
                    setIsFrameOpen(false)
                    setSelectedResult(null)
                }}/>
        </div>
    )
})

export default Search