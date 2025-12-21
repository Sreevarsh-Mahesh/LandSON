'use client';

import { useState, useCallback, useRef, useEffect } from 'react';
import { Upload, FileText, CheckCircle, AlertCircle, Copy, Download, ChevronDown, ChevronUp, User, Building, MapPin, DollarSign, Calendar, Hash, Landmark, Map, FileCheck } from 'lucide-react';

// Types for Tamil Nadu Land Deed
interface JobStatus {
    job_id: string;
    status: 'pending' | 'processing' | 'completed' | 'failed';
    progress: number;
    created_at: string;
    completed_at?: string;
    error?: string;
}

interface ExtractedData {
    vendor: {
        name: string | null;
        father_name: string | null;
        address: string | null;
        aadhaar: string | null;
        pan: string | null;
    };
    vendee: {
        name: string | null;
        father_name: string | null;
        address: string | null;
        aadhaar: string | null;
        pan: string | null;
    };
    property: {
        district: string | null;
        taluk: string | null;
        village: string | null;
        survey_number: string | null;
        subdivision_number: string | null;
        patta_number: string | null;
        land_extent: string | null;
        land_type: string | null;
        address: string | null;
        boundaries: {
            north: string | null;
            south: string | null;
            east: string | null;
            west: string | null;
        };
    };
    transaction: {
        sale_consideration: string | null;
        market_value: string | null;
        stamp_duty: string | null;
        registration_fee: string | null;
    };
    registration: {
        document_number: string | null;
        execution_date: string | null;
        registration_date: string | null;
        sub_registrar_office: string | null;
        book_number: string | null;
        page_number: string | null;
        ec_number: string | null;
    };
}

interface ProcessingResult {
    document_type: string;
    deed_type: string | null;
    extracted_data: ExtractedData;
    confidence_scores: Record<string, number>;
    overall_confidence: number;
    raw_text: string;
}

// API functions with robust error handling
const API_BASE = '/api';

async function safeJsonParse(response: Response): Promise<any> {
    const text = await response.text();
    try {
        return JSON.parse(text);
    } catch {
        // Response is not JSON (likely HTML error page)
        throw new Error(`Server returned non-JSON response: ${text.substring(0, 100)}...`);
    }
}

async function uploadDocument(file: File): Promise<{ job_id: string }> {
    const formData = new FormData();
    formData.append('file', file);

    const response = await fetch(`${API_BASE}/upload`, {
        method: 'POST',
        body: formData,
    });

    const data = await safeJsonParse(response);

    if (!response.ok) {
        throw new Error(data.detail || 'Upload failed');
    }

    return data;
}

async function getJobStatus(jobId: string): Promise<JobStatus> {
    const response = await fetch(`${API_BASE}/status/${jobId}`);

    if (!response.ok) {
        const text = await response.text();
        throw new Error(`Status check failed: ${response.status}`);
    }

    return safeJsonParse(response);
}

async function getResult(jobId: string): Promise<{ result: ProcessingResult }> {
    const response = await fetch(`${API_BASE}/result/${jobId}`);

    if (!response.ok) {
        const text = await response.text();
        throw new Error(`Failed to get result: ${response.status}`);
    }

    return safeJsonParse(response);
}

// Components
function UploadZone({
    onUpload,
    isProcessing,
    onUseSample,
    jobStatus,
    filename,
    statusMessage,
    onReset,
    error
}: {
    onUpload: (file: File) => void;
    isProcessing: boolean;
    onUseSample: () => void;
    jobStatus: JobStatus | null;
    filename: string;
    statusMessage: string;
    onReset: () => void;
    error: string | null;
}) {
    const [isDragging, setIsDragging] = useState(false);
    const inputRef = useRef<HTMLInputElement>(null);

    const handleDragOver = useCallback((e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(true);
    }, []);

    const handleDragLeave = useCallback(() => {
        setIsDragging(false);
    }, []);

    const handleDrop = useCallback((e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(false);
        const file = e.dataTransfer.files[0];
        if (file) onUpload(file);
    }, [onUpload]);

    const handleClick = () => {
        if (!isProcessing) inputRef.current?.click();
    };

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) onUpload(file);
    };

    // Show error state inline
    if (error) {
        return (
            <div className="upload-section">
                <div className="upload-zone error-state">
                    <div className="error-info">
                        <div className="error-icon">
                            <AlertCircle size={40} />
                        </div>
                        <h3>Error</h3>
                        <p className="error-message">{error}</p>
                    </div>
                    <button className="btn btn-primary" onClick={onReset} style={{ marginTop: '24px' }}>
                        Try Again
                    </button>
                </div>
            </div>
        );
    }

    // Show processing state inline
    if (jobStatus && isProcessing) {
        return (
            <div className="upload-section">
                <div className="upload-zone processing-state">
                    <input
                        ref={inputRef}
                        type="file"
                        accept=".pdf,.png,.jpg,.jpeg,.tiff,.tif,.bmp"
                        onChange={handleFileChange}
                        style={{ display: 'none' }}
                    />

                    {/* File uploaded confirmation */}
                    <div className="uploaded-file-info">
                        <div className="file-icon">
                            <FileText size={40} />
                        </div>
                        <h3>{filename}</h3>
                        <p className="status-message">{statusMessage || 'Processing...'}</p>
                    </div>

                    {/* Progress bar */}
                    <div className="inline-progress">
                        <div className="progress-bar">
                            <div className="progress-fill" style={{ width: `${jobStatus.progress}%` }} />
                        </div>
                        <div className="progress-text">
                            <span>{jobStatus.progress}%</span>
                            <span>Processing...</span>
                        </div>
                    </div>

                    <p className="processing-hint">
                        OCR processing can take 30-60 seconds. Please wait...
                    </p>

                    <button className="btn btn-secondary" onClick={onReset} style={{ marginTop: '16px' }}>
                        Cancel
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="upload-section">
            <div
                className={`upload-zone ${isDragging ? 'dragging' : ''}`}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                onClick={handleClick}
                style={{ opacity: isProcessing ? 0.5 : 1, pointerEvents: isProcessing ? 'none' : 'auto' }}
            >
                <input
                    ref={inputRef}
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg,.tiff,.tif,.bmp"
                    onChange={handleFileChange}
                    style={{ display: 'none' }}
                />
                <div className="upload-icon">
                    <Upload />
                </div>
                <h3>Upload Your Land Deed Document</h3>
                <p>Drop your Indian land deed, sale deed, or property document here</p>
                <div className="file-types">
                    <span className="file-type">PDF</span>
                    <span className="file-type">PNG</span>
                    <span className="file-type">JPG</span>
                    <span className="file-type">TIFF</span>
                </div>
            </div>

            {/* Sample Document Section */}
            <div className="sample-section">
                <p className="sample-text">Don't have a document? Try our sample:</p>
                <div className="sample-buttons">
                    <button
                        className="btn btn-secondary sample-btn"
                        onClick={onUseSample}
                        disabled={isProcessing}
                    >
                        <FileText size={16} />
                        Try Sample Document
                    </button>
                    <a
                        href="/sample-land-deed.png"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn btn-outline sample-btn"
                    >
                        <Download size={16} />
                        View Sample
                    </a>
                    <a
                        href="/sample-land-deed.png"
                        download="sample-land-deed.png"
                        className="btn btn-outline sample-btn"
                    >
                        <Download size={16} />
                        Download Sample
                    </a>
                </div>
            </div>
        </div>
    );
}

function ProcessingStatus({ status, filename, statusMessage }: { status: JobStatus; filename: string; statusMessage?: string }) {
    const defaultStatusText = {
        pending: 'Preparing document...',
        processing: 'Extracting text with OCR...',
        completed: 'Processing complete!',
        failed: 'Processing failed',
    }[status.status];

    return (
        <div className="processing-card">
            <div className="processing-header">
                <FileText size={32} style={{ color: 'var(--accent-primary)' }} />
                <div className="file-info">
                    <h4>{filename}</h4>
                    <p>{statusMessage || defaultStatusText}</p>
                </div>
            </div>
            <div className="progress-container">
                <div className="progress-bar">
                    <div className="progress-fill" style={{ width: `${status.progress}%` }} />
                </div>
                <div className="progress-text">
                    <span>{status.progress}%</span>
                    <span>{status.status === 'completed' ? 'Done' : 'Processing...'}</span>
                </div>
            </div>
            {status.status === 'processing' && (
                <p style={{ fontSize: '0.85rem', opacity: 0.7, marginTop: '12px', textAlign: 'center' }}>
                    OCR processing can take 30-60 seconds. Please wait...
                </p>
            )}
        </div>
    );
}

function ConfidenceBadge({ score }: { score: number }) {
    const level = score >= 0.8 ? 'high' : score >= 0.5 ? 'medium' : 'low';
    const icon = score >= 0.8 ? <CheckCircle size={12} /> : <AlertCircle size={12} />;

    return (
        <span className={`confidence-badge ${level}`}>
            {icon}
            {Math.round(score * 100)}%
        </span>
    );
}

function FieldDisplay({ label, value, confidence }: { label: string; value: string | number | null; confidence?: number }) {
    // Hide fields that have no value for cleaner display
    if (!value) return null;

    return (
        <div className="field-group">
            <div className="field-label">{label}</div>
            <div className="field-value">
                {value}
                {confidence !== undefined && confidence > 0 && (
                    <span style={{ marginLeft: '8px' }}>
                        <ConfidenceBadge score={confidence} />
                    </span>
                )}
            </div>
        </div>
    );
}

function ResultsPanel({ result }: { result: ProcessingResult }) {
    const [showRawText, setShowRawText] = useState(false);
    const [copied, setCopied] = useState(false);

    const handleCopy = () => {
        navigator.clipboard.writeText(JSON.stringify(result, null, 2));
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    const handleDownload = () => {
        const blob = new Blob([JSON.stringify(result, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'land_deed_ocr_result.json';
        a.click();
        URL.revokeObjectURL(url);
    };

    const { extracted_data: data, confidence_scores: conf } = result;

    // Count extracted fields
    const countFields = (obj: Record<string, any>): number => {
        return Object.values(obj).reduce((count, val) => {
            if (val && typeof val === 'object' && !Array.isArray(val)) {
                return count + countFields(val);
            }
            return count + (val !== null ? 1 : 0);
        }, 0);
    };
    const extractedCount = countFields(data);

    return (
        <>
            {/* Stats */}
            <div className="stats-row">
                <div className="stat-card">
                    <div className="stat-value">{Math.round(result.overall_confidence * 100)}%</div>
                    <div className="stat-label">Overall Confidence</div>
                </div>
                <div className="stat-card">
                    <div className="stat-value">{extractedCount}</div>
                    <div className="stat-label">Fields Extracted</div>
                </div>
                <div className="stat-card">
                    <div className="stat-value">{result.deed_type || 'Sale Deed'}</div>
                    <div className="stat-label">Document Type</div>
                </div>
                <div className="stat-card">
                    <div className="stat-value">{result.raw_text.split('\n').length}</div>
                    <div className="stat-label">Lines Processed</div>
                </div>
            </div>

            <div className="results-panel">
                {/* Sidebar with extracted fields */}
                <div className="sidebar">
                    {/* Vendor (Seller) */}
                    <div className="result-card">
                        <h3><User size={18} /> Seller Details</h3>
                        <FieldDisplay label="Name" value={data.vendor.name} confidence={conf.vendor_name} />
                        <FieldDisplay label="Father's Name" value={data.vendor.father_name} />
                        <FieldDisplay label="Aadhaar" value={data.vendor.aadhaar} />
                        <FieldDisplay label="PAN" value={data.vendor.pan} />
                        {!data.vendor.name && <p className="no-data">No seller information detected</p>}
                    </div>

                    {/* Vendee (Buyer) */}
                    <div className="result-card">
                        <h3><User size={18} /> Buyer Details</h3>
                        <FieldDisplay label="Name" value={data.vendee.name} confidence={conf.vendee_name} />
                        <FieldDisplay label="Father's Name" value={data.vendee.father_name} />
                        <FieldDisplay label="Aadhaar" value={data.vendee.aadhaar} />
                        <FieldDisplay label="PAN" value={data.vendee.pan} />
                        {!data.vendee.name && <p className="no-data">No buyer information detected</p>}
                    </div>

                    {/* Property Location */}
                    <div className="result-card">
                        <h3><MapPin size={18} /> Property Location</h3>
                        <FieldDisplay label="District" value={data.property.district} confidence={conf.district} />
                        <FieldDisplay label="Taluk" value={data.property.taluk} confidence={conf.taluk} />
                        <FieldDisplay label="Village" value={data.property.village} confidence={conf.village} />
                        {!data.property.district && !data.property.taluk && !data.property.village && (
                            <p className="no-data">No location information detected</p>
                        )}
                    </div>

                    {/* Survey Details */}
                    <div className="result-card">
                        <h3><Map size={18} /> Survey Details</h3>
                        <FieldDisplay label="Survey Number" value={data.property.survey_number} confidence={conf.survey_number} />
                        <FieldDisplay label="Subdivision" value={data.property.subdivision_number} />
                        <FieldDisplay label="Patta Number" value={data.property.patta_number} confidence={conf.patta_number} />
                        <FieldDisplay label="Land Extent" value={data.property.land_extent} />
                        <FieldDisplay label="Land Type" value={data.property.land_type} />
                    </div>

                    {/* Boundaries */}
                    <div className="result-card">
                        <h3><Landmark size={18} /> Property Boundaries</h3>
                        <FieldDisplay label="North" value={data.property.boundaries.north} />
                        <FieldDisplay label="South" value={data.property.boundaries.south} />
                        <FieldDisplay label="East" value={data.property.boundaries.east} />
                        <FieldDisplay label="West" value={data.property.boundaries.west} />
                    </div>

                    {/* Transaction */}
                    <div className="result-card">
                        <h3><DollarSign size={18} /> Transaction Details</h3>
                        <FieldDisplay label="Sale Consideration" value={data.transaction.sale_consideration} confidence={conf.sale_consideration} />
                        <FieldDisplay label="Market Value" value={data.transaction.market_value} />
                        <FieldDisplay label="Stamp Duty" value={data.transaction.stamp_duty} />
                        <FieldDisplay label="Registration Fee" value={data.transaction.registration_fee} />
                    </div>

                    {/* Registration Details */}
                    <div className="result-card">
                        <h3><FileCheck size={18} /> Registration Details</h3>
                        <FieldDisplay label="Document Number" value={data.registration.document_number} />
                        <FieldDisplay label="Execution Date" value={data.registration.execution_date} confidence={conf.execution_date} />
                        <FieldDisplay label="Registration Date" value={data.registration.registration_date} confidence={conf.registration_date} />
                        <FieldDisplay label="Sub-Registrar Office" value={data.registration.sub_registrar_office} />
                        <FieldDisplay label="Book / Page" value={
                            data.registration.book_number ? `Book ${data.registration.book_number}, Page ${data.registration.page_number || 'N/A'}` : null
                        } />
                        <FieldDisplay label="E.C. Number" value={data.registration.ec_number} />
                    </div>
                </div>

                {/* JSON Viewer */}
                <div className="json-viewer">
                    <div className="json-header">
                        <h3><FileText size={18} /> Structured JSON Output</h3>
                        <div className="json-actions">
                            <button className="btn btn-secondary" onClick={handleCopy}>
                                <Copy size={16} />
                                {copied ? 'Copied!' : 'Copy'}
                            </button>
                            <button className="btn btn-primary" onClick={handleDownload}>
                                <Download size={16} />
                                Download
                            </button>
                        </div>
                    </div>
                    <div className="json-content">
                        <pre>{JSON.stringify({
                            document_type: result.document_type,
                            deed_type: result.deed_type,
                            extracted_data: result.extracted_data,
                            confidence_scores: result.confidence_scores
                        }, null, 2)}</pre>
                    </div>
                </div>
            </div>

            {/* Raw Text Toggle */}
            <div className="raw-text-panel">
                <div className="raw-text-header" onClick={() => setShowRawText(!showRawText)}>
                    <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px', margin: 0, fontSize: '0.9rem' }}>
                        <FileText size={18} style={{ color: 'var(--accent-primary)' }} />
                        Raw OCR Text (Tamil + English)
                    </h3>
                    {showRawText ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
                </div>
                {showRawText && (
                    <div className="raw-text-content">
                        {result.raw_text || 'No text extracted'}
                    </div>
                )}
            </div>
        </>
    );
}

// Main Page
export default function Home() {
    const [jobStatus, setJobStatus] = useState<JobStatus | null>(null);
    const [result, setResult] = useState<ProcessingResult | null>(null);
    const [filename, setFilename] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [statusMessage, setStatusMessage] = useState<string>('');
    const pollingRef = useRef<NodeJS.Timeout | null>(null);
    const errorCountRef = useRef<number>(0);
    const MAX_RETRIES = 10;

    const stopPolling = () => {
        if (pollingRef.current) {
            clearInterval(pollingRef.current);
            pollingRef.current = null;
        }
        errorCountRef.current = 0;
    };

    useEffect(() => {
        return () => stopPolling();
    }, []);

    const handleUpload = async (file: File) => {
        setError(null);
        setResult(null);
        setFilename(file.name);
        setStatusMessage('Uploading document...');
        errorCountRef.current = 0;

        try {
            const { job_id } = await uploadDocument(file);
            setJobStatus({ job_id, status: 'pending', progress: 0, created_at: new Date().toISOString() });
            setStatusMessage('Document uploaded. Starting OCR processing...');

            // Poll every 2 seconds (reduced from 1s to reduce load)
            pollingRef.current = setInterval(async () => {
                try {
                    const status = await getJobStatus(job_id);
                    setJobStatus(status);
                    errorCountRef.current = 0; // Reset error count on success

                    // Update status message based on progress
                    if (status.progress < 30) {
                        setStatusMessage('Preprocessing document...');
                    } else if (status.progress < 60) {
                        setStatusMessage('Extracting text with OCR (this may take a minute)...');
                    } else if (status.progress < 90) {
                        setStatusMessage('Analyzing and extracting data fields...');
                    } else {
                        setStatusMessage('Finalizing results...');
                    }

                    if (status.status === 'completed') {
                        stopPolling();
                        setStatusMessage('Fetching results...');
                        try {
                            const { result } = await getResult(job_id);
                            setResult(result);
                            setStatusMessage('');
                        } catch (resultErr) {
                            setError('Processing completed but failed to fetch results. Please try again.');
                        }
                    } else if (status.status === 'failed') {
                        stopPolling();
                        setError(status.error || 'Processing failed. Please try again with a clearer image.');
                    }
                } catch (err) {
                    errorCountRef.current++;
                    console.warn(`Polling error (attempt ${errorCountRef.current}/${MAX_RETRIES}):`, err);

                    if (errorCountRef.current >= MAX_RETRIES) {
                        stopPolling();
                        setError('Connection lost. Please check if the server is running and try again.');
                    } else {
                        // Continue polling - transient error
                        setStatusMessage(`Processing... (reconnecting ${errorCountRef.current}/${MAX_RETRIES})`);
                    }
                }
            }, 2000);

        } catch (err) {
            setError(err instanceof Error ? err.message : 'Upload failed. Please try again.');
        }
    };

    const handleReset = () => {
        stopPolling();
        setJobStatus(null);
        setResult(null);
        setFilename('');
        setError(null);
        setStatusMessage('');
    };

    // Handle using the sample document
    const handleUseSample = async () => {
        try {
            setStatusMessage('Loading sample document...');
            const response = await fetch('/sample-land-deed.png');
            const blob = await response.blob();
            const file = new File([blob], 'sample-land-deed.png', { type: 'image/png' });
            await handleUpload(file);
        } catch (err) {
            setError('Failed to load sample document. Please try uploading your own.');
        }
    };

    const isProcessing = jobStatus?.status === 'pending' || jobStatus?.status === 'processing';

    return (
        <main className="container">
            <header className="header">
                <h1>Indian Land Deed OCR</h1>
                <p>AI-powered extraction from sale deeds, patta, chitta & property documents</p>
            </header>

            {!result && (
                <UploadZone
                    onUpload={handleUpload}
                    isProcessing={isProcessing}
                    onUseSample={handleUseSample}
                    jobStatus={jobStatus}
                    filename={filename}
                    statusMessage={statusMessage}
                    onReset={handleReset}
                    error={error}
                />
            )}

            {result && (
                <>
                    <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '16px' }}>
                        <button className="btn btn-secondary" onClick={handleReset}>
                            Process New Document
                        </button>
                    </div>
                    <ResultsPanel result={result} />
                </>
            )}
        </main>
    );
}
