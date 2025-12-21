import Link from 'next/link';
import { ArrowRight, FileText, Zap, Shield, Search } from 'lucide-react';

export default function LandingPage() {
    return (
        <div className="landing-page">
            {/* Navigation */}
            <nav className="navbar">
                <div className="nav-container">
                    <div className="logo">
                        <img src="/logo.png" alt="LandSON" style={{ height: '40px', width: 'auto', borderRadius: '8px' }} />
                        <span className="logo-text">LandSON</span>
                    </div>
                    <div className="nav-links">
                        <Link href="/">Home</Link>
                        <Link href="/workbench">Demo</Link>
                    </div>
                    <Link href="/workbench" className="btn-cta-nav">
                        Try For Free
                    </Link>
                </div>
            </nav>

            {/* Hero Section */}
            <section className="hero">
                <div className="hero-content">
                    <h1 className="hero-title">
                        Turn Unstructured <br />
                        Land Docs into <span className="highlight">Clean JSON.</span>
                    </h1>
                    <p className="hero-subtitle">
                        Automate land record digitization. Our specialized OCR understands complex legal layouts,
                        handwritten signatures, and regional stamps for Deeds, Patta, and 7/12 records.
                    </p>
                    <div className="hero-actions">
                        <Link href="/workbench" className="btn-cta-primary">
                            Launch OCR Workbench <Zap size={18} fill="currentColor" />
                        </Link>
                        <a href="https://github.com/Sreevarsh-Mahesh/LandSON" target="_blank" className="btn-cta-secondary">
                            View Codebase
                        </a>
                    </div>
                </div>

                {/* Background Grid/Pattern */}
                <div className="hero-bg-pattern"></div>
            </section>

            {/* Features Grid */}
            <section id="features" className="features">
                <div className="features-container">
                    <div className="feature-card">
                        <div className="feature-icon"><FileText size={24} /></div>
                        <h3>Multi-Format Support</h3>
                        <p>Process Sale Deeds, Patta/Chitta, and EC documents in PDF, JPG, or PNG formats.</p>
                    </div>
                    <div className="feature-card">
                        <div className="feature-icon"><Search size={24} /></div>
                        <h3>Smart Extraction</h3>
                        <p>Automatically identifies Seller, Buyer, Survey Numbers, and Property Boundaries.</p>
                    </div>
                    <div className="feature-card">
                        <div className="feature-icon"><Shield size={24} /></div>
                        <h3>Secure Processing</h3>
                        <p>Enterprise-grade security. No data persistence after processing is complete.</p>
                    </div>
                </div>
            </section>

            {/* Footer */}
            <footer className="footer">
                <div className="footer-content">
                    <p className="credit-text">
                        Made by <a href="https://www.linkedin.com/in/sreevarsh-mahesh-gandhi-53b19024a/" target="_blank" className="link-highlight">Sreevarsh Mahesh Gandhi</a>
                    </p>
                    <div className="footer-links">
                        <a href="https://github.com/Sreevarsh-Mahesh" target="_blank">GitHub</a>
                        <span className="separator">•</span>
                        <a href="https://www.linkedin.com/in/sreevarsh-mahesh-gandhi-53b19024a/" target="_blank">LinkedIn</a>
                    </div>
                    <p className="copyright">&copy; 2024 LandSON. Open Source Project.</p>
                </div>
            </footer>
        </div>
    );
}
