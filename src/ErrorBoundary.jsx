import React from 'react';

export default class ErrorBoundary extends React.Component {
  constructor(props) { super(props); this.state = { error: null }; }
  static getDerivedStateFromError(error) { return { error }; }
  componentDidCatch(error, info) { console.error('VIET – Campus Vault render error:', error, info); }
  render() {
    if (this.state.error) return <div style={{minHeight:'100vh',background:'#0b1020',color:'#f8fafc',fontFamily:'system-ui',padding:'32px'}}><h1>VIET – Campus Vault encountered an error</h1><p>Copy this error and send it for troubleshooting:</p><pre style={{whiteSpace:'pre-wrap',background:'#111827',padding:'16px',borderRadius:'12px',color:'#fca5a5'}}>{String(this.state.error?.message || this.state.error)}</pre><button onClick={() => window.location.reload()} style={{padding:'10px 18px',borderRadius:'8px',cursor:'pointer'}}>Reload app</button></div>;
    return this.props.children;
  }
}
