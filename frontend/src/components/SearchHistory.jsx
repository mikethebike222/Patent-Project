import { useState, useEffect } from "react"
import "./SearchHistory.css"

const SearchHistory = ({ onSearchFromHistory }) => {
    // State for managing search history data and UI
    const [history, setHistory] = useState([])
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState("")
    
    // State for collapsed/expanded view with localStorage persistence
    const [collapsed, setCollapsed] = useState(() => {
        try {
            const saved = localStorage.getItem('searchHistoryCollapsed')
            return saved ? JSON.parse(saved) : false
        } catch {
            return false
        }
    })

    // Load search history when component mounts
    useEffect(() => {
        fetchHistory()
    }, [])

    // Auto-refresh history every 30 seconds when expanded to catch new searches
    useEffect(() => {
        const interval = setInterval(() => {
            if (!collapsed) fetchHistory()
        }, 30000)
        
        return () => clearInterval(interval)
    }, [collapsed])

    // Toggle between collapsed and expanded view, saving preference to localStorage
    const toggleCollapsed = () => {
        const next = !collapsed
        setCollapsed(next)
        try { localStorage.setItem('searchHistoryCollapsed', JSON.stringify(next)) } catch {}
    }

    // Fetch search history from the backend API
    const fetchHistory = async () => {
        setLoading(true)
        setError("")
        
        try {
            const response = await fetch("/user/history", {
                credentials: "include"
            });
            
            if (response.status === 401) {
                // User not logged in - this is normal, not an error
                setHistory([])
                setError("")
            } else if (response.ok) {
                const data = await response.json()
                if (data.success) {
                    setHistory(data.history || [])
                } else {
                    setError(data.error || "Failed to load history")
                }
            } else {
                setError("Failed to load search history")
            }
        } catch (error) {
            setError("Network error loading history")
        } finally {
            setLoading(false)
        }
    };

    // Format timestamp to readable date/time string
    const formatTimestamp = (timestamp) => {
        const date = new Date(timestamp)
        return date.toLocaleString()
    }

    // Format search query and filters into a readable display string
    const formatQuery = (query, filters) => {
        let display = query || "No query"
        
        if (filters) {
            // Build array of filter descriptions
            const filterParts = []
            if (filters.cpc_prefix) filterParts.push(`CPC: ${filters.cpc_prefix}`)
            if (filters.keyword_in_title) filterParts.push(`Title: ${filters.keyword_in_title}`)
            if (filters.keyword_in_abstract) filterParts.push(`Abstract: ${filters.keyword_in_abstract}`)
            if (filters.exact_title) filterParts.push(`Exact: ${filters.exact_title}`)
            
            // Append filters to display string if any exist
            if (filterParts.length > 0) {
                display += ` (${filterParts.join(", ")})`
            }
        }
        
        return display
    }

    // Render loading state when fetching history and not collapsed
    if (loading && !collapsed) {
        return (
            <div className="history-container">
                <div className="history-card">
                    <div className="history-header">
                        <h3>Search History</h3>
                        <div>
                            <button 
                                className="history-refresh-btn"
                                onClick={toggleCollapsed}
                            >{collapsed ? 'Show' : 'Hide'}</button>
                        </div>
                    </div>
                    <div className="history-loading">Loading...</div>
                </div>
            </div>
        )
    }

    // Render error state when there's an error and not collapsed
    if (error && !collapsed) {
        return (
            <div className="history-container">
                <div className="history-card">
                    <div className="history-header">
                        <h3>Search History</h3>
                        <div>
                            <button 
                                className="history-refresh-btn"
                                onClick={toggleCollapsed}
                            >{collapsed ? 'Show' : 'Hide'}</button>
                        </div>
                    </div>
                    <div className="history-error">{error}</div>
                </div>
            </div>
        )
    }

    // Render collapsed state (just header with expand button)
    if (collapsed) {
        return (
            <div className="history-container">
                <div className="history-card">
                    <div className="history-header">
                        <h3>Search History</h3>
                        <div>
                            <button 
                                className="history-refresh-btn"
                                onClick={toggleCollapsed}
                            >{collapsed ? 'Show' : 'Hide'}</button>
                        </div>
                    </div>
                </div>
            </div>
        )
    }

    // Render empty state when no search history exists
    if (history.length === 0) {
        return (
            <div className="history-container">
                <div className="history-card">
                    <div className="history-header">
                        <h3>Search History</h3>
                        <div>
                            <button 
                                className="history-refresh-btn"
                                onClick={toggleCollapsed}
                            >{collapsed ? '▾' : '▴'}</button>
                        </div>
                    </div>
                    <div className="history-empty">No search history yet</div>
                </div>
            </div>
        )
    }

    // Render full search history with list of recent searches
    return (
        <div className="history-container">
            <div className="history-card">
                <div className="history-header">
                    <h3>Recent Searches</h3>
                    <div>
                        <button 
                            className="history-refresh-btn"
                            onClick={toggleCollapsed}
                            title={collapsed ? 'Expand' : 'Collapse'}
                        >{collapsed ? '▾' : '▴'}</button>
                        <button 
                            className="history-refresh-btn"
                            onClick={fetchHistory}
                            disabled={loading}
                            title="Refresh">
                            {loading ? "..." : "↻"}
                        </button>
                    </div>
                </div>
                {!collapsed && (
                    <div className="history-list">
                    {history.map((item, index) => (
                        <div 
                            key={index} 
                            className="history-item"
                            onClick={() => onSearchFromHistory(item)}>
                            <div className="history-query">
                                {formatQuery(item.query, item.filters)}
                            </div>
                            <div className="history-meta">
                                <span className="history-time">
                                    {formatTimestamp(item.timestamp)}
                                </span>
                                <span className="history-results">
                                    {item.result_count} results
                                </span>
                            </div>
                        </div>
                    ))}
                </div>
                )}
            </div>
        </div>
    )
}

export default SearchHistory
