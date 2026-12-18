import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'حدث خطأ غير متوقع في التطبيق.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          dir="rtl"
          className="flex min-h-screen flex-col items-center justify-center bg-[#f4f2ec] p-6 text-center text-[#22262b]"
        >
          <div className="max-w-md rounded-2xl border border-[#e4dfd4] bg-[#fffdf8] p-6 shadow-sm">
            <h1 className="text-lg font-extrabold text-[#1f6f5c]">دفتر الحمام — تنبيه</h1>
            <p className="mt-2 text-sm text-[#48505a]">
              حدث خطأ أثناء تحميل البيانات أو الواجهة. يرجى إعادة تحميل الصفحة.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 rounded-lg bg-[#1f6f5c] px-4 py-2 text-sm font-bold text-white cursor-pointer"
            >
              إعادة تحميل الصفحة
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
