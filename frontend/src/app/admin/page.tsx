'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Settings, Download, CheckCircle, XCircle, Loader2, RefreshCw, Home, Server, Cpu, Database } from 'lucide-react';

const API_BASE = '/api';

interface ModelInfo {
    loaded: boolean;
    loading?: boolean;
    error?: string | null;
    model_name?: string;
    size_mb: number;
    languages?: string[];
}

interface ModelStatus {
    models: {
        bert_ner: ModelInfo;
        easyocr: ModelInfo;
    };
    ready_for_demo: boolean;
}

interface SystemInfo {
    python_version: string;
    platform: string;
    jobs_in_memory: number;
    models: {
        bert_loaded: boolean;
        bert_loading: boolean;
        bert_error: string | null;
        easyocr_loaded: boolean;
    };
}

export default function AdminPage() {
    const [modelStatus, setModelStatus] = useState<ModelStatus | null>(null);
    const [systemInfo, setSystemInfo] = useState<SystemInfo | null>(null);
    const [loading, setLoading] = useState(true);
    const [downloading, setDownloading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const fetchStatus = async () => {
        try {
            setLoading(true);
            setError(null);

            const [modelRes, sysRes] = await Promise.all([
                fetch(`${API_BASE}/admin/model-status`),
                fetch(`${API_BASE}/admin/system-info`)
            ]);

            if (!modelRes.ok || !sysRes.ok) {
                throw new Error('Failed to fetch status');
            }

            const modelData = await modelRes.json();
            const sysData = await sysRes.json();

            setModelStatus(modelData);
            setSystemInfo(sysData);
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Failed to connect to backend');
        } finally {
            setLoading(false);
        }
    };

    const downloadModels = async () => {
        try {
            setDownloading(true);
            setError(null);

            const res = await fetch(`${API_BASE}/admin/download-models`, {
                method: 'POST'
            });

            if (!res.ok) {
                throw new Error('Failed to trigger download');
            }

            // Poll for status
            const pollInterval = setInterval(async () => {
                await fetchStatus();
                if (modelStatus?.models.bert_ner.loaded || modelStatus?.models.bert_ner.error) {
                    clearInterval(pollInterval);
                    setDownloading(false);
                }
            }, 3000);

            // Timeout after 3 minutes
            setTimeout(() => {
                clearInterval(pollInterval);
                setDownloading(false);
            }, 180000);

        } catch (err) {
            setError(err instanceof Error ? err.message : 'Download failed');
            setDownloading(false);
        }
    };

    useEffect(() => {
        fetchStatus();
        // Refresh every 10 seconds if downloading
        const interval = setInterval(() => {
            if (downloading) {
                fetchStatus();
            }
        }, 10000);
        return () => clearInterval(interval);
    }, [downloading]);

    return (
        <div style={{
            minHeight: '100vh',
            background: 'linear-gradient(135deg, #1a1a2e 0%, #16213e 50%, #0f3460 100%)',
            color: 'white',
            padding: '2rem'
        }}>
            {/* Header */}
            <header style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: '2rem',
                paddingBottom: '1rem',
                borderBottom: '1px solid rgba(255,255,255,0.1)'
            }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                    <Settings size={32} style={{ color: '#60a5fa' }} />
                    <div>
                        <h1 style={{ fontSize: '1.5rem', fontWeight: 700, margin: 0 }}>Admin Panel</h1>
                        <p style={{ fontSize: '0.875rem', color: '#9ca3af', margin: 0 }}>Model Management & System Status</p>
                    </div>
                </div>
                <div style={{ display: 'flex', gap: '1rem' }}>
                    <Link href="/" style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.5rem',
                        padding: '0.5rem 1rem',
                        background: 'rgba(255,255,255,0.1)',
                        borderRadius: '0.5rem',
                        color: 'white',
                        textDecoration: 'none'
                    }}>
                        <Home size={18} /> Home
                    </Link>
                    <button
                        onClick={fetchStatus}
                        style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.5rem',
                            padding: '0.5rem 1rem',
                            background: '#3b82f6',
                            border: 'none',
                            borderRadius: '0.5rem',
                            color: 'white',
                            cursor: 'pointer'
                        }}
                    >
                        <RefreshCw size={18} /> Refresh
                    </button>
                </div>
            </header>

            {/* Error */}
            {error && (
                <div style={{
                    background: 'rgba(239, 68, 68, 0.2)',
                    border: '1px solid #ef4444',
                    borderRadius: '0.5rem',
                    padding: '1rem',
                    marginBottom: '2rem',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem'
                }}>
                    <XCircle size={20} style={{ color: '#ef4444' }} />
                    <span>{error}</span>
                </div>
            )}

            {/* Loading */}
            {loading && !modelStatus ? (
                <div style={{ textAlign: 'center', padding: '4rem' }}>
                    <Loader2 size={48} style={{ animation: 'spin 1s linear infinite', color: '#60a5fa' }} />
                    <p style={{ marginTop: '1rem', color: '#9ca3af' }}>Loading status...</p>
                </div>
            ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(400px, 1fr))', gap: '2rem' }}>

                    {/* Model Status Card */}
                    <div style={{
                        background: 'rgba(255,255,255,0.05)',
                        borderRadius: '1rem',
                        padding: '1.5rem',
                        border: '1px solid rgba(255,255,255,0.1)'
                    }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1.5rem' }}>
                            <Cpu size={24} style={{ color: '#60a5fa' }} />
                            <h2 style={{ fontSize: '1.25rem', fontWeight: 600, margin: 0 }}>ML Models</h2>
                        </div>

                        {/* Demo Ready Status */}
                        <div style={{
                            background: modelStatus?.ready_for_demo ? 'rgba(34, 197, 94, 0.2)' : 'rgba(239, 68, 68, 0.2)',
                            border: `1px solid ${modelStatus?.ready_for_demo ? '#22c55e' : '#ef4444'}`,
                            borderRadius: '0.5rem',
                            padding: '1rem',
                            marginBottom: '1.5rem',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.75rem'
                        }}>
                            {modelStatus?.ready_for_demo ? (
                                <CheckCircle size={24} style={{ color: '#22c55e' }} />
                            ) : (
                                <XCircle size={24} style={{ color: '#ef4444' }} />
                            )}
                            <div>
                                <div style={{ fontWeight: 600 }}>
                                    {modelStatus?.ready_for_demo ? 'Ready for Demo' : 'Not Ready'}
                                </div>
                                <div style={{ fontSize: '0.875rem', color: '#9ca3af' }}>
                                    {modelStatus?.ready_for_demo
                                        ? 'All models loaded, system ready'
                                        : 'Some models need to be downloaded'}
                                </div>
                            </div>
                        </div>

                        {/* BERT Model */}
                        <div style={{
                            background: 'rgba(0,0,0,0.2)',
                            borderRadius: '0.5rem',
                            padding: '1rem',
                            marginBottom: '1rem'
                        }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                                <span style={{ fontWeight: 600 }}>BERT NER</span>
                                {modelStatus?.models.bert_ner.loaded ? (
                                    <span style={{ color: '#22c55e', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                                        <CheckCircle size={16} /> Loaded
                                    </span>
                                ) : modelStatus?.models.bert_ner.loading || downloading ? (
                                    <span style={{ color: '#f59e0b', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                                        <Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} /> Downloading...
                                    </span>
                                ) : (
                                    <span style={{ color: '#ef4444', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                                        <XCircle size={16} /> Not Loaded
                                    </span>
                                )}
                            </div>
                            <div style={{ fontSize: '0.875rem', color: '#9ca3af' }}>
                                {modelStatus?.models.bert_ner.model_name} ({modelStatus?.models.bert_ner.size_mb}MB)
                            </div>
                            {modelStatus?.models.bert_ner.error && (
                                <div style={{ fontSize: '0.875rem', color: '#ef4444', marginTop: '0.5rem' }}>
                                    Error: {modelStatus.models.bert_ner.error}
                                </div>
                            )}
                        </div>

                        {/* EasyOCR Model */}
                        <div style={{
                            background: 'rgba(0,0,0,0.2)',
                            borderRadius: '0.5rem',
                            padding: '1rem',
                            marginBottom: '1.5rem'
                        }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                                <span style={{ fontWeight: 600 }}>EasyOCR</span>
                                {modelStatus?.models.easyocr.loaded ? (
                                    <span style={{ color: '#22c55e', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                                        <CheckCircle size={16} /> Loaded
                                    </span>
                                ) : (
                                    <span style={{ color: '#f59e0b', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                                        <Loader2 size={16} /> Pending
                                    </span>
                                )}
                            </div>
                            <div style={{ fontSize: '0.875rem', color: '#9ca3af' }}>
                                Languages: {modelStatus?.models.easyocr.languages?.join(', ')} ({modelStatus?.models.easyocr.size_mb}MB)
                            </div>
                        </div>

                        {/* Download Button */}
                        {!modelStatus?.models.bert_ner.loaded && (
                            <button
                                onClick={downloadModels}
                                disabled={downloading}
                                style={{
                                    width: '100%',
                                    padding: '1rem',
                                    background: downloading ? '#4b5563' : '#3b82f6',
                                    border: 'none',
                                    borderRadius: '0.5rem',
                                    color: 'white',
                                    fontWeight: 600,
                                    cursor: downloading ? 'not-allowed' : 'pointer',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    gap: '0.5rem'
                                }}
                            >
                                {downloading ? (
                                    <>
                                        <Loader2 size={20} style={{ animation: 'spin 1s linear infinite' }} />
                                        Downloading BERT Model...
                                    </>
                                ) : (
                                    <>
                                        <Download size={20} />
                                        Download BERT Model (433MB)
                                    </>
                                )}
                            </button>
                        )}
                    </div>

                    {/* System Info Card */}
                    <div style={{
                        background: 'rgba(255,255,255,0.05)',
                        borderRadius: '1rem',
                        padding: '1.5rem',
                        border: '1px solid rgba(255,255,255,0.1)'
                    }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1.5rem' }}>
                            <Server size={24} style={{ color: '#60a5fa' }} />
                            <h2 style={{ fontSize: '1.25rem', fontWeight: 600, margin: 0 }}>System Info</h2>
                        </div>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                            <div style={{
                                background: 'rgba(0,0,0,0.2)',
                                borderRadius: '0.5rem',
                                padding: '1rem'
                            }}>
                                <div style={{ fontSize: '0.875rem', color: '#9ca3af', marginBottom: '0.25rem' }}>Platform</div>
                                <div style={{ fontFamily: 'monospace', fontSize: '0.875rem' }}>
                                    {systemInfo?.platform || 'N/A'}
                                </div>
                            </div>

                            <div style={{
                                background: 'rgba(0,0,0,0.2)',
                                borderRadius: '0.5rem',
                                padding: '1rem'
                            }}>
                                <div style={{ fontSize: '0.875rem', color: '#9ca3af', marginBottom: '0.25rem' }}>Python Version</div>
                                <div style={{ fontFamily: 'monospace', fontSize: '0.875rem' }}>
                                    {systemInfo?.python_version?.split(' ')[0] || 'N/A'}
                                </div>
                            </div>

                            <div style={{
                                background: 'rgba(0,0,0,0.2)',
                                borderRadius: '0.5rem',
                                padding: '1rem'
                            }}>
                                <div style={{ fontSize: '0.875rem', color: '#9ca3af', marginBottom: '0.25rem' }}>Jobs in Memory</div>
                                <div style={{ fontSize: '1.5rem', fontWeight: 700 }}>
                                    {systemInfo?.jobs_in_memory ?? 0}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Instructions */}
            <div style={{
                marginTop: '2rem',
                background: 'rgba(59, 130, 246, 0.1)',
                border: '1px solid rgba(59, 130, 246, 0.3)',
                borderRadius: '1rem',
                padding: '1.5rem'
            }}>
                <h3 style={{ margin: '0 0 1rem 0', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <Database size={20} /> Demo Instructions
                </h3>
                <ol style={{ margin: 0, paddingLeft: '1.5rem', lineHeight: 1.8 }}>
                    <li>Click <strong>"Download BERT Model"</strong> button above</li>
                    <li>Wait 1-2 minutes for the 433MB model to download</li>
                    <li>Once status shows <strong>"Ready for Demo"</strong>, go to the Workbench</li>
                    <li>Upload a land deed document to test</li>
                </ol>
            </div>

            <style jsx>{`
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>
        </div>
    );
}
