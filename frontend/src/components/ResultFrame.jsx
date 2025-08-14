import { useEffect, useState } from "react"
import "./ResultFrame.css"

const ResultFrame = ({ result, isOpen, onClose }) => {
    // State for managing full patent data and loading states
    const [fullPatentData, setFullPatentData] = useState(null)
    const [isLoadingPatent, setIsLoadingPatent] = useState(false)
    const [showFullPatent, setShowFullPatent] = useState(false)

    // Handle keyboard events and body scroll when modal is open
    useEffect(() => {
        const handleEscape = (e) => {
                    if (e.key === 'Escape') {
            onClose()
        }
        };

        if (isOpen) {
            document.addEventListener('keydown', handleEscape)
            document.body.style.overflow = 'hidden' // Prevent background scrolling
        }

        return () => {
            document.removeEventListener('keydown', handleEscape)
            document.body.style.overflow = 'unset'
        }
    }, [isOpen, onClose])

    // Clean up state when modal closes
    useEffect(() => {
        if (!isOpen) {
            setFullPatentData(null)
            setShowFullPatent(false)
        }
    }, [isOpen])

    // Fetch complete patent data from the backend API
    const fetchFullPatentData = async () => {
        if (fullPatentData) {
            setShowFullPatent(true)
            return
        }

        setIsLoadingPatent(true)
        try {
            const encodedTitle = encodeURIComponent(result.title);
            const response = await fetch(`http://localhost:8081/patent/${encodedTitle}`);
            
            if (!response.ok) {
                throw new Error('Failed to fetch patent data');
            }
            
            const data = await response.json()
            setFullPatentData(data.patent)
            setShowFullPatent(true)
        } catch (error) {
            console.error('Error fetching patent data:', error)
            alert('Failed to fetch full patent data. Please try again.')
        } finally {
            setIsLoadingPatent(false)
        }
    };

    const handleBackToText = () => {
        setShowFullPatent(false)
    }

    // Early return if modal is not open or no result is selected
    if (!isOpen || !result) {
        return null
    }

    // Render full patent data view when available
    if (showFullPatent && fullPatentData) {
        return (
            <div className="modal-overlay" onClick={onClose}>
                <div className="modal-content full-patent" onClick={(e) => e.stopPropagation()}>
                    <div className="modal-header">
                        <h2 className="modal-title">{fullPatentData.title}</h2>
                        <button className="modal-close" onClick={onClose}>
                            ×
                        </button>
                    </div>

                    <div className="modal-body">
                        <div className="patent-full-data">
                            {/* Basic patent information section */}
                            <div className="patent-section">
                                <h3>Basic Information</h3>
                                <div className="patent-info-grid">
                                    <div className="info-item">
                                        <label>Document Number:</label>
                                        <span>{fullPatentData.doc_number}</span>
                                    </div>
                                    <div className="info-item">
                                        <label>Classification:</label>
                                        <span>{fullPatentData.classification}</span>
                                    </div>
                                    <div className="info-item">
                                        <label>Filename:</label>
                                        <span>{fullPatentData.filename}</span>
                                    </div>
                                </div>
                            </div>

                            {/* Patent abstract section */}
                            <div className="patent-section">
                                <h3>Abstract</h3>
                                <div className="patent-text">
                                    {fullPatentData.abstract}
                                </div>
                            </div>

                            {/* Patent claims section */}
                            <div className="patent-section">
                                            <h3>Claims</h3>
                                            <div className="claims-list">
                                                {fullPatentData.claims
                                                    .filter(claim => claim && claim.trim() !== '')
                                                    .map((claim, index) => (
                                                        <div key={index} className="claim-item">
                                                            <span className="claim-number">{index + 1}.</span>
                                                            <span className="claim-text">{claim}</span>
                                                        </div>
                                                    ))}
                                            </div>
                                        </div>

                                        {/* Patent detailed description section */}
                                        <div className="patent-section">
                                            <h3>Detailed Description</h3>
                                            <div className="description-list">
                                                {fullPatentData.detailed_description
                                                    .filter(paragraph => paragraph && paragraph.trim() !== '')
                                                    .map((paragraph, index) => (
                                                        <div key={index} className="description-item">
                                                            <span className="paragraph-number">{index + 1}.</span>
                                                            <span className="paragraph-text">{paragraph}</span>
                                                        </div>
                                                    ))}
                                            </div>
                                        </div>

                            {/* Patent BibTeX citation section */}
                            <div className="patent-section">
                                <h3>BibTeX Citation</h3>
                                <div className="bibtex-content">
                                    <pre>{fullPatentData.bibtex}</pre>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="modal-footer">
                        <button className="modal-button secondary" onClick={handleBackToText}>
                            Back to Text
                        </button>
                        <button className="modal-button secondary" onClick={onClose}>
                            Close
                        </button>
                    </div>
                </div>
            </div>
        )
    }

    // Render the initial result view with option to load full patent data
    return (
        <div className="modal-overlay" onClick={onClose}>
            <div className="modal-content" onClick={(e) => e.stopPropagation()}>
                <div className="modal-header">
                    <h2 className="modal-title">{result.title}</h2>
                    <button className="modal-close" onClick={onClose}>
                        ×
                    </button>
                </div>

                <div className="modal-body">
                    {/* Display the selected result text content */}
                    <div className="text-content">
                        <div className="text-header">
                            <span className="text-type">{result.unit} #{result.unit_index + 1}</span>
                        </div>
                        <div className="text-body">
                            {result.full_text || result.abstract}
                        </div>
                    </div>
                </div>

                <div className="modal-footer">
                    {/* Action buttons for the result view */}
                    <button 
                        className="modal-button primary" 
                        onClick={fetchFullPatentData}
                        disabled={isLoadingPatent}
                    >
                        {isLoadingPatent ? 'Loading...' : 'View Full Patent Data'}
                    </button>
                    <button className="modal-button secondary" onClick={onClose}>
                        Close
                    </button>
                </div>
            </div>
        </div>
    )
}

export default ResultFrame
