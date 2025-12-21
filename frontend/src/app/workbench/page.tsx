'use client';

import { useState, useCallback, useRef, useEffect } from 'react';
import Link from 'next/link';
import { Upload, FileText, CheckCircle, AlertCircle, Copy, Download, ChevronDown, ChevronUp, User, Building, MapPin, DollarSign, Calendar, Hash, Landmark, Map, FileCheck, ArrowLeft, Loader2, Maximize2, ZoomIn, ZoomOut, X, RefreshCw } from 'lucide-react';

// --- Types ---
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

// Annotation marker type
interface AnnotationMarker {
    id: string;
    label: string;
    section: string;
    color: string;
    top: string;
    left: string;
}

// --- API Functions ---
const API_BASE = '/api';

async function safeJsonParse(response: Response): Promise<any> {
    const text = await response.text();
    try {
        return JSON.parse(text);
    } catch {
        throw new Error(`Server returned non-JSON response: ${text.substring(0, 100)}...`);
    }
}

async function uploadDocument(file: File): Promise<{ job_id: string }> {
    const formData = new FormData();
    formData.append('file', file);
    const response = await fetch(`${API_BASE}/upload`, { method: 'POST', body: formData });
    const data = await safeJsonParse(response);
    if (!response.ok) throw new Error(data.detail || 'Upload failed');
    return data;
}

async function getJobStatus(jobId: string): Promise<JobStatus> {
    const response = await fetch(`${API_BASE}/status/${jobId}`);
    if (!response.ok) throw new Error(`Status check failed: ${response.status}`);
    return safeJsonParse(response);
}

async function getResult(jobId: string): Promise<{ result: ProcessingResult }> {
    const response = await fetch(`${API_BASE}/result/${jobId}`);
    if (!response.ok) throw new Error(`Failed to get result: ${response.status}`);
    return safeJsonParse(response);
}

// --- Components ---

function ConfidenceBadge({ score }: { score: number }) {
    const color = score >= 0.8 ? '#10b981' : score >= 0.5 ? '#f59e0b' : '#ef4444';
    return (
        <span style={{
            backgroundColor: `${color}15`,
            color: color,
            padding: '2px 8px',
            borderRadius: '12px',
            fontSize: '0.75rem',
            fontWeight: 600,
            display: 'inline-flex',
            alignItems: 'center',
            gap: '4px'
        }}>
            {Math.round(score * 100)}%
        </span>
    );
}

function FieldRow({ label, value, confidence, highlighted }: { label: string; value: string | number | null; confidence?: number; highlighted?: boolean }) {
    if (!value) return null;
    return (
        <div style={{
            display: 'flex',
            justifyContent: 'space-between',
            padding: '8px 12px',
            borderBottom: '1px solid #f0f0f0',
            background: highlighted ? '#dbeafe' : 'transparent',
            borderRadius: highlighted ? '6px' : '0',
            transition: 'background 0.3s ease'
        }}>
            <span style={{ color: '#64748b', fontSize: '0.9rem' }}>{label}</span>
            <div style={{ textAlign: 'right', display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '4px' }}>
                <span style={{ fontWeight: 500, color: '#0f172a' }}>{value}</span>
                {confidence !== undefined && <ConfidenceBadge score={confidence} />}
            </div>
        </div>
    );
}

function SectionCard({ title, icon: Icon, children, id, highlighted }: { title: string; icon: any; children: React.ReactNode; id?: string; highlighted?: boolean }) {
    if (!children) return null;
    return (
        <div id={id} style={{
            background: 'white',
            borderRadius: '12px',
            padding: '20px',
            marginBottom: '20px',
            boxShadow: highlighted ? '0 0 0 2px #3b82f6' : '0 1px 3px rgba(0,0,0,0.05)',
            border: highlighted ? '2px solid #3b82f6' : '1px solid #e2e8f0',
            transition: 'all 0.3s ease'
        }}>
            <h3 style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                fontSize: '1rem',
                fontWeight: 600,
                color: '#334155',
                marginBottom: '16px',
                borderBottom: '1px solid #f1f5f9',
                paddingBottom: '12px'
            }}>
                <Icon size={18} color="#3b82f6" /> {title}
            </h3>
            {children}
        </div>
    );
}

// Error Display Component
function ErrorDisplay({ message, onRetry, onDismiss }: { message: string; onRetry: () => void; onDismiss: () => void }) {
    return (
        <div style={{
            background: '#fef2f2',
            border: '1px solid #fecaca',
            borderRadius: '12px',
            padding: '20px',
            display: 'flex',
            alignItems: 'flex-start',
            gap: '16px',
            marginBottom: '24px'
        }}>
            <div style={{
                background: '#fee2e2',
                borderRadius: '50%',
                padding: '12px',
                flexShrink: 0
            }}>
                <AlertCircle size={24} color="#dc2626" />
            </div>
            <div style={{ flex: 1 }}>
                <h3 style={{ color: '#991b1b', fontWeight: 600, marginBottom: '4px' }}>Processing Error</h3>
                <p style={{ color: '#b91c1c', fontSize: '0.9rem', marginBottom: '16px' }}>{message}</p>
                <div style={{ display: 'flex', gap: '12px' }}>
                    <button onClick={onRetry} style={{
                        background: '#dc2626',
                        color: 'white',
                        padding: '8px 16px',
                        borderRadius: '8px',
                        border: 'none',
                        cursor: 'pointer',
                        fontWeight: 600,
                        fontSize: '0.85rem',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px'
                    }}>
                        <RefreshCw size={14} /> Try Again
                    </button>
                    <button onClick={onDismiss} style={{
                        background: 'white',
                        color: '#991b1b',
                        padding: '8px 16px',
                        borderRadius: '8px',
                        border: '1px solid #fecaca',
                        cursor: 'pointer',
                        fontWeight: 600,
                        fontSize: '0.85rem'
                    }}>
                        Dismiss
                    </button>
                </div>
            </div>
        </div>
    );
}

// Scan Line Effect Component
function ScanLineEffect() {
    return (
        <div style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            overflow: 'hidden',
            pointerEvents: 'none',
            zIndex: 10
        }}>
            <div className="scan-line" style={{
                position: 'absolute',
                left: 0,
                right: 0,
                height: '4px',
                background: 'linear-gradient(90deg, transparent, #3b82f6, #06b6d4, #3b82f6, transparent)',
                boxShadow: '0 0 20px #3b82f6, 0 0 40px #3b82f6',
                animation: 'scanLine 2s ease-in-out infinite'
            }} />
            <style jsx>{`
                @keyframes scanLine {
                    0% { top: 0%; opacity: 1; }
                    50% { top: 100%; opacity: 0.8; }
                    100% { top: 0%; opacity: 1; }
                }
            `}</style>
        </div>
    );
}

// Annotation Marker Component
function AnnotationMarkerComponent({ marker, onClick, isActive }: { marker: AnnotationMarker; onClick: () => void; isActive: boolean }) {
    return (
        <button
            onClick={onClick}
            title={marker.label}
            style={{
                position: 'absolute',
                top: marker.top,
                left: marker.left,
                width: isActive ? '32px' : '24px',
                height: isActive ? '32px' : '24px',
                borderRadius: '50%',
                background: isActive ? marker.color : `${marker.color}cc`,
                border: isActive ? '3px solid white' : '2px solid white',
                boxShadow: isActive ? `0 0 0 3px ${marker.color}, 0 4px 12px rgba(0,0,0,0.3)` : '0 2px 8px rgba(0,0,0,0.2)',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'white',
                fontSize: '0.7rem',
                fontWeight: 700,
                transition: 'all 0.2s ease',
                zIndex: 20
            }}
        >
            {marker.id}
        </button>
    );
}

// --- Workbench Page ---

export default function Workbench() {
    const [jobStatus, setJobStatus] = useState<JobStatus | null>(null);
    const [result, setResult] = useState<ProcessingResult | null>(null);
    const [filename, setFilename] = useState('');
    const [previewUrl, setPreviewUrl] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [statusMessage, setStatusMessage] = useState<string>('');
    const [activeTab, setActiveTab] = useState<'data' | 'json'>('data');
    const [highlightedSection, setHighlightedSection] = useState<string | null>(null);

    const pollingRef = useRef<NodeJS.Timeout | null>(null);
    const errorCountRef = useRef<number>(0);
    const MAX_RETRIES = 10;
    const inputRef = useRef<HTMLInputElement>(null);

    const stopPolling = () => {
        if (pollingRef.current) {
            clearInterval(pollingRef.current);
            pollingRef.current = null;
        }
        errorCountRef.current = 0;
    };

    useEffect(() => {
        return () => {
            stopPolling();
            if (previewUrl) URL.revokeObjectURL(previewUrl);
        };
    }, []);

    // Clear highlight after 3 seconds
    useEffect(() => {
        if (highlightedSection) {
            const timer = setTimeout(() => setHighlightedSection(null), 3000);
            return () => clearTimeout(timer);
        }
    }, [highlightedSection]);

    const handleUpload = async (file: File) => {
        setError(null);
        setResult(null);
        setFilename(file.name);
        setStatusMessage('Uploading document...');
        errorCountRef.current = 0;

        if (previewUrl) URL.revokeObjectURL(previewUrl);
        const objectUrl = URL.createObjectURL(file);
        setPreviewUrl(objectUrl);

        try {
            const { job_id } = await uploadDocument(file);
            setJobStatus({ job_id, status: 'pending', progress: 0, created_at: new Date().toISOString() });
            setStatusMessage('Starting OCR engine...');

            pollingRef.current = setInterval(async () => {
                try {
                    const status = await getJobStatus(job_id);
                    setJobStatus(status);
                    errorCountRef.current = 0;

                    if (status.progress < 30) setStatusMessage('Preprocessing image...');
                    else if (status.progress < 60) setStatusMessage('Running OCR extraction...');
                    else if (status.progress < 90) setStatusMessage('Extracting entities...');
                    else setStatusMessage('Finalizing results...');

                    if (status.status === 'completed') {
                        stopPolling();
                        setStatusMessage('Fetching results...');
                        const { result } = await getResult(job_id);
                        setResult(result);
                        setStatusMessage('');
                    } else if (status.status === 'failed') {
                        stopPolling();
                        setError(status.error || 'Processing failed. The document may be unreadable or in an unsupported format.');
                    }
                } catch (err) {
                    errorCountRef.current++;
                    if (errorCountRef.current >= MAX_RETRIES) {
                        stopPolling();
                        setError('Connection lost. Please check your internet connection and try again.');
                    }
                }
            }, 2000);

        } catch (err) {
            const errorMessage = err instanceof Error ? err.message : 'Upload failed';
            if (errorMessage.includes('File type not allowed')) {
                setError('This file type is not supported. Please upload a PDF, PNG, JPG, or JPEG file.');
            } else if (errorMessage.includes('File too large')) {
                setError('The file is too large. Maximum file size is 50MB.');
            } else if (errorMessage.includes('Empty file')) {
                setError('The file appears to be empty. Please select a valid document.');
            } else {
                setError(`Upload failed: ${errorMessage}`);
            }
        }
    };

    const handleUseSample = async () => {
        setStatusMessage('Loading sample document...');
        try {
            const response = await fetch('/sample-land-deed.png');
            if (!response.ok) throw new Error('Sample not found');
            const blob = await response.blob();
            const file = new File([blob], 'sample-land-deed.png', { type: 'image/png' });
            await handleUpload(file);
        } catch (err) {
            setError('Could not load the sample document. Please try uploading your own file.');
            setStatusMessage('');
        }
    };

    const handleReset = () => {
        stopPolling();
        setJobStatus(null);
        setResult(null);
        setFilename('');
        setError(null);
        setStatusMessage('');
        setPreviewUrl(null);
        setHighlightedSection(null);
    };

    const handleMarkerClick = (section: string) => {
        setActiveTab('data');
        setHighlightedSection(section);
        // Scroll to section
        const element = document.getElementById(`section-${section}`);
        if (element) {
            element.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
    };

    const isProcessing = jobStatus?.status === 'pending' || jobStatus?.status === 'processing';

    // Generate annotation markers based on extracted data
    const getAnnotationMarkers = (): AnnotationMarker[] => {
        if (!result) return [];
        const markers: AnnotationMarker[] = [];
        const data = result.extracted_data;

        if (data.vendor?.name) {
            markers.push({ id: '1', label: 'Seller Info', section: 'vendor', color: '#3b82f6', top: '15%', left: '10%' });
        }
        if (data.vendee?.name) {
            markers.push({ id: '2', label: 'Buyer Info', section: 'vendee', color: '#10b981', top: '25%', left: '85%' });
        }
        if (data.property?.district || data.property?.survey_number) {
            markers.push({ id: '3', label: 'Property Details', section: 'property', color: '#f59e0b', top: '45%', left: '15%' });
        }
        if (data.transaction?.sale_consideration) {
            markers.push({ id: '4', label: 'Transaction', section: 'transaction', color: '#ef4444', top: '65%', left: '80%' });
        }
        if (data.registration?.document_number) {
            markers.push({ id: '5', label: 'Registration', section: 'registration', color: '#8b5cf6', top: '85%', left: '20%' });
        }

        return markers;
    };

    // --- Subcomponents ---

    const EmptyState = () => (
        <div style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            height: '100%',
            minHeight: '60vh',
            textAlign: 'center',
            background: 'white',
            borderRadius: '16px',
            border: '2px dashed #e2e8f0'
        }}>
            <div style={{ background: '#eff6ff', padding: '24px', borderRadius: '50%', marginBottom: '24px' }}>
                <Upload size={48} color="#3b82f6" />
            </div>
            <h2 style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: '12px', color: '#1e293b' }}>Upload Land Deed</h2>
            <p style={{ color: '#64748b', maxWidth: '400px', marginBottom: '32px' }}>
                Drag and drop your Sale Deed, Patta, or Text Document here. Supports PDF, JPG, PNG.
            </p>

            <div style={{ display: 'flex', gap: '16px' }}>
                <button
                    onClick={() => inputRef.current?.click()}
                    style={{
                        background: '#2563eb',
                        color: 'white',
                        padding: '12px 24px',
                        borderRadius: '8px',
                        fontWeight: 600,
                        border: 'none',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px'
                    }}
                >
                    <Upload size={18} /> Upload Document
                </button>
                <button
                    onClick={handleUseSample}
                    style={{
                        background: 'white',
                        color: '#475569',
                        padding: '12px 24px',
                        borderRadius: '8px',
                        fontWeight: 600,
                        border: '1px solid #cbd5e1',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px'
                    }}
                >
                    <FileText size={18} /> Try Sample
                </button>
            </div>
            <input
                ref={inputRef}
                type="file"
                accept=".pdf,.png,.jpg,.jpeg"
                onChange={(e) => e.target.files?.[0] && handleUpload(e.target.files[0])}
                style={{ display: 'none' }}
            />
        </div>
    );

    const ProcessingView = () => (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px', height: 'calc(100vh - 112px)' }}>
            {/* Left: Document Preview with Scan Effect */}
            <div style={{
                background: '#1e293b',
                borderRadius: '16px',
                overflow: 'hidden',
                display: 'flex',
                flexDirection: 'column',
                border: '1px solid #334155',
                position: 'relative'
            }}>
                <div style={{
                    padding: '12px 20px',
                    background: '#0f172a',
                    borderBottom: '1px solid #334155',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center'
                }}>
                    <h3 style={{ fontSize: '0.9rem', fontWeight: 600, color: '#94a3b8', display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <FileText size={16} /> Scanning Document...
                    </h3>
                    <span style={{ color: '#3b82f6', fontSize: '0.85rem', fontWeight: 500 }}>{jobStatus?.progress || 0}%</span>
                </div>
                <div style={{ flex: 1, overflow: 'hidden', display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '20px', position: 'relative' }}>
                    {previewUrl && (
                        <>
                            <img
                                src={previewUrl}
                                alt="Document Preview"
                                style={{ maxWidth: '100%', maxHeight: '100%', opacity: 0.7, filter: 'grayscale(30%)' }}
                            />
                            <ScanLineEffect />
                        </>
                    )}
                </div>
            </div>

            {/* Right: Processing Status */}
            <div style={{
                background: 'white',
                borderRadius: '16px',
                padding: '40px',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                textAlign: 'center'
            }}>
                <div style={{ marginBottom: '24px' }}>
                    <Loader2 size={56} color="#3b82f6" style={{ animation: 'spin 1.5s linear infinite' }} />
                </div>
                <h2 style={{ fontSize: '1.5rem', fontWeight: 600, marginBottom: '8px', color: '#0f172a' }}>Processing Document</h2>
                <p style={{ color: '#64748b', marginBottom: '32px', fontSize: '1rem' }}>{statusMessage}</p>

                <div style={{ width: '100%', maxWidth: '400px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px', fontSize: '0.85rem' }}>
                        <span style={{ color: '#64748b' }}>Progress</span>
                        <span style={{ color: '#3b82f6', fontWeight: 600 }}>{jobStatus?.progress || 0}%</span>
                    </div>
                    <div style={{ width: '100%', height: '8px', background: '#f1f5f9', borderRadius: '4px', overflow: 'hidden' }}>
                        <div style={{
                            width: `${jobStatus?.progress || 0}%`,
                            height: '100%',
                            background: 'linear-gradient(90deg, #3b82f6, #06b6d4)',
                            transition: 'width 0.3s ease'
                        }} />
                    </div>
                </div>

                <p style={{ marginTop: '24px', color: '#94a3b8', fontSize: '0.85rem' }}>
                    {filename}
                </p>

                <style jsx>{`
                    @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
                `}</style>
            </div>
        </div>
    );

    const markers = getAnnotationMarkers();

    return (
        <div style={{ minHeight: '100vh', background: '#f8fafc', display: 'flex', flexDirection: 'column' }}>
            {/* Header */}
            <header style={{
                background: 'white',
                borderBottom: '1px solid #e2e8f0',
                padding: '0 24px',
                height: '64px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                position: 'sticky',
                top: 0,
                zIndex: 50
            }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                    <Link href="/" style={{ color: '#64748b', display: 'flex', alignItems: 'center' }}>
                        <ArrowLeft size={20} />
                    </Link>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <img src="/logo.png" alt="Logo" style={{ width: '32px', height: '32px', borderRadius: '6px' }} />
                        <span style={{ fontWeight: 700, fontSize: '1.2rem', color: '#0f172a' }}>LandSON <span style={{ fontWeight: 400, color: '#64748b', fontSize: '1rem' }}>Workbench</span></span>
                    </div>
                </div>

                {result && (
                    <div style={{ display: 'flex', gap: '24px', fontSize: '0.9rem' }}>
                        <div style={{ display: 'flex', flexDirection: 'column' }}>
                            <span style={{ color: '#64748b', fontSize: '0.75rem' }}>Confidence</span>
                            <span style={{ fontWeight: 600, color: result.overall_confidence > 0.8 ? '#10b981' : '#f59e0b' }}>{Math.round(result.overall_confidence * 100)}%</span>
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column' }}>
                            <span style={{ color: '#64748b', fontSize: '0.75rem' }}>Type</span>
                            <span style={{ fontWeight: 600 }}>{result.deed_type || 'Unknown'}</span>
                        </div>
                        <button onClick={handleReset} style={{
                            background: 'none', border: '1px solid #e2e8f0',
                            padding: '4px 12px', borderRadius: '6px',
                            cursor: 'pointer', fontSize: '0.85rem', fontWeight: 500,
                            alignSelf: 'center'
                        }}>
                            New Upload
                        </button>
                    </div>
                )}
            </header>

            {/* Main Content */}
            <main style={{ flex: 1, padding: '24px', display: 'flex', flexDirection: 'column' }}>
                {/* Error Display */}
                {error && (
                    <ErrorDisplay
                        message={error}
                        onRetry={handleReset}
                        onDismiss={() => { setError(null); handleReset(); }}
                    />
                )}

                {!isProcessing && !result && !error && <EmptyState />}
                {isProcessing && !error && <ProcessingView />}

                {result && (
                    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: '24px', height: 'calc(100vh - 112px)' }}>
                        {/* Left: Document Preview with Annotations */}
                        <div style={{
                            background: '#e2e8f0',
                            borderRadius: '16px',
                            overflow: 'hidden',
                            display: 'flex',
                            flexDirection: 'column',
                            border: '1px solid #cbd5e1'
                        }}>
                            <div style={{
                                padding: '12px 20px',
                                background: 'white',
                                borderBottom: '1px solid #e2e8f0',
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center'
                            }}>
                                <h3 style={{ fontSize: '0.9rem', fontWeight: 600, color: '#475569', display: 'flex', alignItems: 'center', gap: '8px' }}>
                                    <FileText size={16} /> Source Document
                                </h3>
                                <div style={{ display: 'flex', gap: '8px' }}>
                                    <button title="Zoom In" style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b' }}><ZoomIn size={18} /></button>
                                    <button title="Zoom Out" style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b' }}><ZoomOut size={18} /></button>
                                </div>
                            </div>
                            <div style={{ flex: 1, overflow: 'auto', display: 'flex', justifyContent: 'center', alignItems: 'center', background: '#f8fafc', padding: '20px', position: 'relative' }}>
                                {previewUrl ? (
                                    <div style={{ position: 'relative', display: 'inline-block' }}>
                                        <img
                                            src={previewUrl}
                                            alt="Document Preview"
                                            style={{ maxWidth: '100%', maxHeight: '100%', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)' }}
                                        />
                                        {/* Annotation Markers */}
                                        {markers.map(marker => (
                                            <AnnotationMarkerComponent
                                                key={marker.id}
                                                marker={marker}
                                                onClick={() => handleMarkerClick(marker.section)}
                                                isActive={highlightedSection === marker.section}
                                            />
                                        ))}
                                    </div>
                                ) : (
                                    <div style={{ textAlign: 'center', color: '#94a3b8' }}>
                                        <FileText size={48} style={{ opacity: 0.5, margin: '0 auto 16px' }} />
                                        <p>Preview not available for this file type</p>
                                    </div>
                                )}
                            </div>
                            {/* Legend */}
                            {markers.length > 0 && (
                                <div style={{ padding: '12px 20px', background: 'white', borderTop: '1px solid #e2e8f0', display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
                                    {markers.map(m => (
                                        <button
                                            key={m.id}
                                            onClick={() => handleMarkerClick(m.section)}
                                            style={{
                                                display: 'flex',
                                                alignItems: 'center',
                                                gap: '6px',
                                                fontSize: '0.75rem',
                                                color: '#475569',
                                                background: highlightedSection === m.section ? '#dbeafe' : 'transparent',
                                                border: 'none',
                                                cursor: 'pointer',
                                                padding: '4px 8px',
                                                borderRadius: '4px'
                                            }}
                                        >
                                            <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: m.color }} />
                                            {m.label}
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>

                        {/* Right: Extracted Data */}
                        <div style={{
                            background: 'transparent',
                            borderRadius: '16px',
                            display: 'flex',
                            flexDirection: 'column',
                            overflow: 'hidden'
                        }}>
                            <div style={{
                                display: 'flex',
                                gap: '4px',
                                padding: '4px',
                                background: '#e2e8f0',
                                borderRadius: '12px',
                                width: 'fit-content',
                                marginBottom: '16px'
                            }}>
                                <button
                                    onClick={() => setActiveTab('data')}
                                    style={{
                                        padding: '8px 24px',
                                        borderRadius: '8px',
                                        border: 'none',
                                        background: activeTab === 'data' ? 'white' : 'transparent',
                                        color: activeTab === 'data' ? '#0f172a' : '#64748b',
                                        fontWeight: 600,
                                        fontSize: '0.9rem',
                                        cursor: 'pointer',
                                        boxShadow: activeTab === 'data' ? '0 1px 2px rgba(0,0,0,0.05)' : 'none'
                                    }}
                                >
                                    Extracted Data
                                </button>
                                <button
                                    onClick={() => setActiveTab('json')}
                                    style={{
                                        padding: '8px 24px',
                                        borderRadius: '8px',
                                        border: 'none',
                                        background: activeTab === 'json' ? 'white' : 'transparent',
                                        color: activeTab === 'json' ? '#0f172a' : '#64748b',
                                        fontWeight: 600,
                                        fontSize: '0.9rem',
                                        cursor: 'pointer',
                                        boxShadow: activeTab === 'json' ? '0 1px 2px rgba(0,0,0,0.05)' : 'none'
                                    }}
                                >
                                    JSON Response
                                </button>
                            </div>

                            <div style={{ flex: 1, overflow: 'auto', paddingRight: '4px' }}>
                                {activeTab === 'data' ? (
                                    <>
                                        <SectionCard title="Seller Details" icon={User} id="section-vendor" highlighted={highlightedSection === 'vendor'}>
                                            <FieldRow label="Name" value={result.extracted_data.vendor.name} confidence={result.confidence_scores.vendor_name} highlighted={highlightedSection === 'vendor'} />
                                            <FieldRow label="Father's Name" value={result.extracted_data.vendor.father_name} />
                                            <FieldRow label="Aadhaar" value={result.extracted_data.vendor.aadhaar} />
                                            {!result.extracted_data.vendor.name && <p style={{ textAlign: 'center', fontSize: '0.85rem', color: '#94a3b8', fontStyle: 'italic', padding: '12px 0' }}>No seller information detected</p>}
                                        </SectionCard>

                                        <SectionCard title="Buyer Details" icon={User} id="section-vendee" highlighted={highlightedSection === 'vendee'}>
                                            <FieldRow label="Name" value={result.extracted_data.vendee.name} confidence={result.confidence_scores.vendee_name} highlighted={highlightedSection === 'vendee'} />
                                            <FieldRow label="Father's Name" value={result.extracted_data.vendee.father_name} />
                                            <FieldRow label="Aadhaar" value={result.extracted_data.vendee.aadhaar} />
                                            {!result.extracted_data.vendee.name && <p style={{ textAlign: 'center', fontSize: '0.85rem', color: '#94a3b8', fontStyle: 'italic', padding: '12px 0' }}>No buyer information detected</p>}
                                        </SectionCard>

                                        <SectionCard title="Property Location" icon={MapPin} id="section-property" highlighted={highlightedSection === 'property'}>
                                            <FieldRow label="District" value={result.extracted_data.property.district} confidence={result.confidence_scores.district} highlighted={highlightedSection === 'property'} />
                                            <FieldRow label="Taluk" value={result.extracted_data.property.taluk} confidence={result.confidence_scores.taluk} />
                                            <FieldRow label="Village" value={result.extracted_data.property.village} confidence={result.confidence_scores.village} />
                                            <FieldRow label="Survey Number" value={result.extracted_data.property.survey_number} confidence={result.confidence_scores.survey_number} />
                                            <FieldRow label="Patta Number" value={result.extracted_data.property.patta_number} confidence={result.confidence_scores.patta_number} />
                                            <FieldRow label="Land Extent" value={result.extracted_data.property.land_extent} />
                                            {!result.extracted_data.property.district && <p style={{ textAlign: 'center', fontSize: '0.85rem', color: '#94a3b8', fontStyle: 'italic', padding: '12px 0' }}>No location information detected</p>}
                                        </SectionCard>

                                        <SectionCard title="Transaction Details" icon={DollarSign} id="section-transaction" highlighted={highlightedSection === 'transaction'}>
                                            <FieldRow label="Sale Consideration" value={result.extracted_data.transaction.sale_consideration} confidence={result.confidence_scores.sale_consideration} highlighted={highlightedSection === 'transaction'} />
                                            <FieldRow label="Market Value" value={result.extracted_data.transaction.market_value} />
                                            <FieldRow label="Registration Fee" value={result.extracted_data.transaction.registration_fee} />
                                        </SectionCard>

                                        <SectionCard title="Registration Info" icon={FileCheck} id="section-registration" highlighted={highlightedSection === 'registration'}>
                                            <FieldRow label="Document Number" value={result.extracted_data.registration.document_number} highlighted={highlightedSection === 'registration'} />
                                            <FieldRow label="Execution Date" value={result.extracted_data.registration.execution_date} />
                                            <FieldRow label="Registration Date" value={result.extracted_data.registration.registration_date} />
                                        </SectionCard>
                                    </>
                                ) : (
                                    <div style={{
                                        background: '#1e293b',
                                        borderRadius: '12px',
                                        padding: '24px',
                                        color: '#e2e8f0',
                                        fontFamily: 'monospace',
                                        height: '100%',
                                        overflow: 'auto',
                                        fontSize: '0.9rem',
                                        boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)'
                                    }}>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '16px' }}>
                                            <span style={{ color: '#94a3b8' }}>JSON Response</span>
                                            <button
                                                onClick={() => navigator.clipboard.writeText(JSON.stringify(result, null, 2))}
                                                style={{ background: 'rgba(255,255,255,0.1)', border: 'none', color: 'white', padding: '4px 8px', borderRadius: '4px', cursor: 'pointer', fontSize: '0.8rem' }}
                                            >
                                                Copy
                                            </button>
                                        </div>
                                        <pre style={{ margin: 0 }}>
                                            {JSON.stringify({ extracted_data: result.extracted_data }, null, 2)}
                                        </pre>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                )}
            </main>
        </div>
    );
}
