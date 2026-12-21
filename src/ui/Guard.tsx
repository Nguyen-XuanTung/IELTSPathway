import { Component, type ReactNode } from "react";
import { useLocation } from "react-router-dom";

/** Trình duyệt báo lỗi này khi một mảnh mã không tải được: mất mạng, hoặc web vừa cập nhật. */
const CHUNK = /dynamically imported module|module script failed|unable to preload/i;

class Boundary extends Component<{ at: string; children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidUpdate(before: { at: string }) {
    if (before.at !== this.props.at && this.state.error) this.setState({ error: null });
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    const chunk = CHUNK.test(error.message);
    return (
      <div role="alert" className="mx-auto max-w-3xl px-4 py-12">
        <h1 className="text-3xl">{chunk ? "Chưa tải được trang này" : "Trang này gặp lỗi"}</h1>
        <p className="mt-3 text-lg">
          {!chunk ? "Tải lại thường là hết. Nếu vẫn lỗi, bạn có thể học phần khác, dữ liệu đã lưu không bị ảnh hưởng."
            : navigator.onLine ? "Mạng vừa chập chờn hoặc web vừa có bản mới. Tải lại để lấy bản mới nhất."
              : "Bạn đang mất mạng và trang này chưa được lưu trên máy. Có mạng lại thì tải lại trang."}
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <button type="button" className="btn btn-main" onClick={() => location.reload()}>Tải lại trang</button>
          <a className="btn btn-line" href="/">Về trang chủ</a>
        </div>
      </div>
    );
  }
}

/** Một trang hỏng thì chỉ trang đó báo lỗi, sang trang khác là dùng tiếp được. */
export function Guard({ children }: { children: ReactNode }) {
  return <Boundary at={useLocation().pathname}>{children}</Boundary>;
}
