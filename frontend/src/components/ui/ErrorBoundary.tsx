import { Component, type ErrorInfo, type ReactNode } from 'react'
import { ErrorState } from './PageState'

interface ErrorBoundaryProps {
  children: ReactNode
  onReset?: () => void
}

interface ErrorBoundaryState {
  error: Error | null
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('UI ErrorBoundary caught:', error, info.componentStack)
  }

  render() {
    if (this.state.error) {
      return (
        <main className="page-container page-container-narrow">
          <ErrorState
            title="เกิดข้อผิดพลาดในการแสดงผลหน้าจอ"
            message={this.state.error.message || 'กรุณาลองโหลดหน้านี้ใหม่อีกครั้ง'}
            onRetry={() => {
              this.setState({ error: null })
              this.props.onReset?.()
            }}
          />
        </main>
      )
    }
    return this.props.children
  }
}
