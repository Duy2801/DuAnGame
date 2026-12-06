import { Component, type ErrorInfo, type ReactNode } from 'react';
import { IS_DEV, devError } from '../services/safeError';

interface ErrorBoundaryProps {
  children: ReactNode;
  /** Nhãn khu vực để hiển thị thông báo thân thiện khi có lỗi cục bộ */
  label?: string;
  /** true = lỗi cấp toàn ứng dụng (màn hình đầy đủ); false = thẻ phục hồi gọn trong khu vực */
  fullScreen?: boolean;
  /** Callback tùy chọn khi người dùng bấm nút Đóng/Khôi phục */
  onRecover?: () => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

/**
 * Lớp chặn lỗi React: đảm bảo 1 lỗi đột xuất ở bất kỳ giao diện/cửa sổ nào
 * KHÔNG BAO GIỜ làm trắng màn hình hay văng toàn bộ game đang chạy.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    const msg = error instanceof Error ? error.message : String(error ?? 'Lỗi không xác định');
    return { hasError: true, message: msg.slice(0, 220) };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    devError(`[ErrorBoundary:${this.props.label ?? 'app'}]`, error, info.componentStack);
  }

  private handleReset = () => {
    this.setState({ hasError: false, message: '' });
    this.props.onRecover?.();
  };

  render() {
    if (!this.state.hasError) return this.props.children;
    const { label, fullScreen } = this.props;

    if (!fullScreen) {
      return (
        <div
          role="alert"
          style={{
            padding: '18px 16px',
            margin: '8px auto',
            maxWidth: 420,
            borderRadius: 14,
            background: 'rgba(15, 23, 42, 0.94)',
            border: '1px solid rgba(248, 113, 113, 0.5)',
            color: '#f8fafc',
            textAlign: 'center',
            boxShadow: '0 12px 32px rgba(0,0,0,0.45)',
          }}
        >
          <div style={{ fontSize: 22, marginBottom: 6 }}>⚠️</div>
          <div style={{ fontWeight: 800, fontSize: 14, marginBottom: 4 }}>
            {label ? `Khu vực ${label} vừa gặp trục trặc nhỏ` : 'Giao diện vừa gặp trục trặc nhỏ'}
          </div>
          <div style={{ fontSize: 12, color: '#cbd5e1', marginBottom: 12 }}>
            Tiến trình chơi của bạn vẫn an toàn. Nhấn khôi phục để tiếp tục ngay.
          </div>
          <button
            type="button"
            onClick={this.handleReset}
            style={{
              padding: '8px 16px',
              borderRadius: 10,
              border: '1px solid rgba(56, 189, 248, 0.6)',
              background: 'linear-gradient(135deg, #0ea5e9, #14b8a6)',
              color: '#fff',
              fontWeight: 800,
              fontSize: 13,
              cursor: 'pointer',
            }}
          >
            🔄 Khôi phục ngay
          </button>
        </div>
      );
    }

    return (
      <div
        role="alert"
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 9999,
          display: 'grid',
          placeItems: 'center',
          padding: 20,
          background: 'radial-gradient(circle at 50% 30%, #10203a, #060b16)',
          color: '#f8fafc',
          fontFamily: "var(--font-ui, 'Be Vietnam Pro', system-ui, sans-serif)",
        }}
      >
        <div
          style={{
            width: 'min(440px, 100%)',
            padding: '24px 22px',
            borderRadius: 20,
            background: 'rgba(15, 23, 42, 0.95)',
            border: '1px solid rgba(250, 204, 21, 0.38)',
            boxShadow: '0 24px 64px rgba(0,0,0,0.65)',
            textAlign: 'center',
          }}
        >
          <div style={{ fontSize: 34, marginBottom: 8 }}>🎣</div>
          <h2 style={{ margin: '0 0 8px', fontSize: 19, fontWeight: 900 }}>Tạm gián đoạn hiển thị</h2>
          <p style={{ margin: '0 0 16px', fontSize: 13, color: '#cbd5e1', lineHeight: 1.5 }}>
            Tiến trình và dữ liệu nhân vật của bạn vẫn an toàn.
          </p>
          {IS_DEV && this.state.message && (
            <div
              style={{
                marginBottom: 14,
                padding: '8px 10px',
                borderRadius: 10,
                background: 'rgba(2, 6, 23, 0.65)',
                border: '1px solid rgba(148, 163, 184, 0.2)',
                fontSize: 11.5,
                color: '#fca5a5',
                wordBreak: 'break-word',
              }}
            >
              {this.state.message}
            </div>
          )}
          <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={this.handleReset}
              style={{
                padding: '10px 18px',
                borderRadius: 12,
                border: '1px solid rgba(56, 189, 248, 0.6)',
                background: 'linear-gradient(135deg, #0ea5e9, #14b8a6)',
                color: '#fff',
                fontWeight: 800,
                fontSize: 13.5,
                cursor: 'pointer',
              }}
            >
              🔄 Tiếp tục chơi
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              style={{
                padding: '10px 18px',
                borderRadius: 12,
                border: '1px solid rgba(148, 163, 184, 0.35)',
                background: 'rgba(30, 41, 59, 0.9)',
                color: '#e2e8f0',
                fontWeight: 800,
                fontSize: 13.5,
                cursor: 'pointer',
              }}
            >
              ⟳ Tải lại trang
            </button>
          </div>
        </div>
      </div>
    );
  }
}
