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

// API functions
const API_BASE = '/api';

async function uploadDocument(file: File): Promise<{ job_id: string }> {
    const formData = new FormData();
    formData.append('file', file);

    const response = await fetch(`${API_BASE}/upload`, {
        method: 'POST',
        body: formData,
    });

    if (!response.ok) {
        const error = await response.json();
        throw new Error(error.detail || 'Upload failed');
    }

    return response.json();
}

async function getJobStatus(jobId: string): Promise<JobStatus> {
    const response = await fetch(`${API_BASE}/status/${jobId}`);
    if (!response.ok) throw new Error('Failed to get status');
    return response.json();
}

async function getResult(jobId: string): Promise<{ result: ProcessingResult }> {
    const response = await fetch(`${API_BASE}/result/${jobId}`);
    if (!response.ok) throw new Error('Failed to get result');
    return response.json();
}

// Components
function UploadZone({ onUpload, isProcessing }: { onUpload: (file: File) => void; isProcessing: boolean }) {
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

    return (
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
            <h3>உங்கள் நில ஆவணத்தை இங்கே விடுங்கள்</h3>
            <p>Drop your Tamil Nadu land deed document here</p>
            <div className="file-types">
                <span className="file-type">PDF</span>
                <span className="file-type">PNG</span>
                <span className="file-type">JPG</span>
                <span className="file-type">TIFF</span>
            </div>
        </div>
    );
}

function ProcessingStatus({ status, filename }: { status: JobStatus; filename: string }) {
    const statusText = {
        pending: 'Preparing document...',
        processing: 'Extracting text (Tamil + English)...',
        completed: 'Processing complete!',
        failed: 'Processing failed',
    }[status.status];

    return (
        <div className="processing-card">
            <div className="processing-header">
                <FileText size={32} style={{ color: 'var(--accent-primary)' }} />
                <div className="file-info">
                    <h4>{filename}</h4>
                    <p>{statusText}</p>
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

function FieldDisplay({ label, tamilLabel, value, confidence }: { label: string; tamilLabel?: string; value: string | number | null; confidence?: number }) {
    return (
        <div className="field-group">
            <div className="field-label">
                {label}
                {tamilLabel && <span style={{ marginLeft: '8px', opacity: 0.7 }}>({tamilLabel})</span>}
            </div>
            <div className={`field-value ${!value ? 'empty' : ''}`}>
                {value ?? 'Not detected'}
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
        a.download = 'tamil_nadu_land_deed.json';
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
                        <h3><User size={18} /> Vendor (விற்பனையாளர்)</h3>
                        <FieldDisplay label="Name" tamilLabel="பெயர்" value={data.vendor.name} confidence={conf.vendor_name} />
                        <FieldDisplay label="Father's Name" value={data.vendor.father_name} />
                        <FieldDisplay label="Aadhaar" value={data.vendor.aadhaar} />
                        <FieldDisplay label="PAN" value={data.vendor.pan} />
                    </div>

                    {/* Vendee (Buyer) */}
                    <div className="result-card">
                        <h3><User size={18} /> Vendee (வாங்குபவர்)</h3>
                        <FieldDisplay label="Name" tamilLabel="பெயர்" value={data.vendee.name} confidence={conf.vendee_name} />
                        <FieldDisplay label="Father's Name" value={data.vendee.father_name} />
                        <FieldDisplay label="Aadhaar" value={data.vendee.aadhaar} />
                        <FieldDisplay label="PAN" value={data.vendee.pan} />
                    </div>

                    {/* Property Location */}
                    <div className="result-card">
                        <h3><MapPin size={18} /> Location (இடம்)</h3>
                        <FieldDisplay label="District" tamilLabel="மாவட்டம்" value={data.property.district} confidence={conf.district} />
                        <FieldDisplay label="Taluk" tamilLabel="தாலுகா" value={data.property.taluk} confidence={conf.taluk} />
                        <FieldDisplay label="Village" tamilLabel="கிராமம்" value={data.property.village} confidence={conf.village} />
                    </div>

                    {/* Survey Details */}
                    <div className="result-card">
                        <h3><Map size={18} /> Survey Details (சர்வே விவரங்கள்)</h3>
                        <FieldDisplay label="Survey No." tamilLabel="சர்வே எண்" value={data.property.survey_number} confidence={conf.survey_number} />
                        <FieldDisplay label="Subdivision" tamilLabel="உட்பிரிவு" value={data.property.subdivision_number} />
                        <FieldDisplay label="Patta No." tamilLabel="பட்டா எண்" value={data.property.patta_number} confidence={conf.patta_number} />
                        <FieldDisplay label="Land Extent" tamilLabel="பரப்பு" value={data.property.land_extent} />
                        <FieldDisplay label="Land Type" tamilLabel="நில வகை" value={data.property.land_type} />
                    </div>

                    {/* Boundaries */}
                    <div className="result-card">
                        <h3><Landmark size={18} /> Boundaries (எல்லைகள்)</h3>
                        <FieldDisplay label="North" tamilLabel="வடக்கு" value={data.property.boundaries.north} />
                        <FieldDisplay label="South" tamilLabel="தெற்கு" value={data.property.boundaries.south} />
                        <FieldDisplay label="East" tamilLabel="கிழக்கு" value={data.property.boundaries.east} />
                        <FieldDisplay label="West" tamilLabel="மேற்கு" value={data.property.boundaries.west} />
                    </div>

                    {/* Transaction */}
                    <div className="result-card">
                        <h3><DollarSign size={18} /> Transaction (பரிவர்த்தனை)</h3>
                        <FieldDisplay label="Sale Consideration" tamilLabel="விற்பனை தொகை" value={data.transaction.sale_consideration} confidence={conf.sale_consideration} />
                        <FieldDisplay label="Market Value" tamilLabel="சந்தை மதிப்பு" value={data.transaction.market_value} />
                        <FieldDisplay label="Stamp Duty" tamilLabel="முத்திரை கட்டணம்" value={data.transaction.stamp_duty} />
                        <FieldDisplay label="Registration Fee" tamilLabel="பதிவு கட்டணம்" value={data.transaction.registration_fee} />
                    </div>

                    {/* Registration Details */}
                    <div className="result-card">
                        <h3><FileCheck size={18} /> Registration (பதிவு)</h3>
                        <FieldDisplay label="Document No." tamilLabel="ஆவண எண்" value={data.registration.document_number} />
                        <FieldDisplay label="Execution Date" value={data.registration.execution_date} confidence={conf.execution_date} />
                        <FieldDisplay label="Registration Date" tamilLabel="பதிவு தேதி" value={data.registration.registration_date} confidence={conf.registration_date} />
                        <FieldDisplay label="Sub-Registrar Office" tamilLabel="உதவி பதிவாளர்" value={data.registration.sub_registrar_office} />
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
    const pollingRef = useRef<NodeJS.Timeout | null>(null);

    const stopPolling = () => {
        if (pollingRef.current) {
            clearInterval(pollingRef.current);
            pollingRef.current = null;
        }
    };

    useEffect(() => {
        return () => stopPolling();
    }, []);

    const handleUpload = async (file: File) => {
        setError(null);
        setResult(null);
        setFilename(file.name);

        try {
            const { job_id } = await uploadDocument(file);
            setJobStatus({ job_id, status: 'pending', progress: 0, created_at: new Date().toISOString() });

            pollingRef.current = setInterval(async () => {
                try {
                    const status = await getJobStatus(job_id);
                    setJobStatus(status);

                    if (status.status === 'completed') {
                        stopPolling();
                        const { result } = await getResult(job_id);
                        setResult(result);
                    } else if (status.status === 'failed') {
                        stopPolling();
                        setError(status.error || 'Processing failed');
                    }
                } catch (err) {
                    stopPolling();
                    setError('Failed to check status');
                }
            }, 1000);

        } catch (err) {
            setError(err instanceof Error ? err.message : 'Upload failed');
        }
    };

    const handleReset = () => {
        stopPolling();
        setJobStatus(null);
        setResult(null);
        setFilename('');
        setError(null);
    };

    const isProcessing = jobStatus?.status === 'pending' || jobStatus?.status === 'processing';

    return (
        <main className="container">
            <header className="header">
                <h1>Tamil Nadu Land Deed OCR</h1>
                <p>தமிழ்நாடு நில ஆவண OCR - AI-powered extraction from sale deeds, patta & chitta</p>
            </header>

            {!result && (
                <UploadZone onUpload={handleUpload} isProcessing={isProcessing} />
            )}

            {error && (
                <div className="processing-card" style={{ borderColor: 'var(--error)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', color: 'var(--error)' }}>
                        <AlertCircle size={24} />
                        <div>
                            <h4>Error</h4>
                            <p style={{ color: 'var(--text-secondary)' }}>{error}</p>
                        </div>
                    </div>
                    <button className="btn btn-secondary" onClick={handleReset} style={{ marginTop: '16px' }}>
                        Try Again
                    </button>
                </div>
            )}

            {jobStatus && !result && !error && (
                <ProcessingStatus status={jobStatus} filename={filename} />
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
