import { Component, type ErrorInfo, type ReactNode } from 'react';
import { errorFallback as s } from './frame.styles';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('ErrorBoundary caught an error:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <div className={s.root}>
          <p className={s.title}>Slideshow Error</p>
          <p className={s.message}>{this.state.error?.message || 'An unexpected error occurred'}</p>
          <p className={s.hint}>The slideshow will attempt to recover automatically</p>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
