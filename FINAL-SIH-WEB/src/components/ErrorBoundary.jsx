import { Component } from 'react';

class ErrorBoundary extends Component {
    constructor(props) {
        super(props);
        this.state = { hasError: false, error: null };
    }

    static getDerivedStateFromError(error) {
        return { hasError: true, error };
    }

    componentDidCatch(error, errorInfo) {
        console.error('[IOTREX ErrorBoundary]', error, errorInfo);
    }

    handleReload = () => {
        window.location.reload();
    };

    handleGoHome = () => {
        window.location.assign('/');
    };

    render() {
        if (this.state.hasError) {
            return (
                <div
                    role="alert"
                    style={{
                        minHeight: '100vh',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: '24px',
                        backgroundColor: '#f4f9f1',
                        fontFamily: 'system-ui, -apple-system, sans-serif',
                        color: '#14532d'
                    }}
                >
                    <div
                        style={{
                            maxWidth: '460px',
                            width: '100%',
                            background: '#ffffff',
                            border: '1px solid #d1e7c5',
                            borderRadius: '16px',
                            padding: '32px',
                            textAlign: 'center',
                            boxShadow: '0 10px 30px rgba(20, 83, 45, 0.08)'
                        }}
                    >
                        <h1 style={{ margin: '0 0 12px', fontSize: '1.4rem', fontWeight: 700 }}>
                            Something went wrong
                        </h1>
                        <p style={{ margin: '0 0 24px', fontSize: '0.95rem', color: '#374151', lineHeight: 1.5 }}>
                            IOTREX encountered an unexpected display error. Reload the page to restore your dashboard.
                        </p>
                        <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', flexWrap: 'wrap' }}>
                            <button
                                type="button"
                                onClick={this.handleReload}
                                style={{
                                    padding: '10px 20px',
                                    borderRadius: '8px',
                                    border: 'none',
                                    backgroundColor: '#14532d',
                                    color: '#ffffff',
                                    fontWeight: 600,
                                    cursor: 'pointer'
                                }}
                            >
                                Reload Page
                            </button>
                            <button
                                type="button"
                                onClick={this.handleGoHome}
                                style={{
                                    padding: '10px 20px',
                                    borderRadius: '8px',
                                    border: '1px solid #14532d',
                                    backgroundColor: '#ffffff',
                                    color: '#14532d',
                                    fontWeight: 600,
                                    cursor: 'pointer'
                                }}
                            >
                                Go to Home
                            </button>
                        </div>
                    </div>
                </div>
            );
        }

        return this.props.children;
    }
}

export default ErrorBoundary;
