import React, { useState } from "react";
import { Lock } from "lucide-react";
import { AlertBanner, Button, Card } from "../ui/Primitives";
import { useAppContext } from "../../context/AppContext";

export function LoginView({ configured }: { configured: boolean }) {
  const { login } = useAppContext();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await login(username, password);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Đăng nhập thất bại.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-[var(--bg-canvas)] text-[var(--ink-primary)]">
      <Card className="w-full max-w-md space-y-5 p-6">
        <div className="space-y-1.5 border-b border-[var(--border-subtle)] pb-4">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--accent-primary)]">
            <Lock className="w-4 h-4" aria-hidden="true" />
            <span>Khu vực học tập cá nhân</span>
          </div>
          <h1 className="font-editorial text-2xl font-bold">IELTS Pathway 7.5</h1>
          <p className="text-sm text-[var(--ink-secondary)]">
            Đăng nhập bằng tài khoản cá nhân để đồng bộ bài viết, từ vựng FSRS và tiến độ giữa các thiết bị.
          </p>
        </div>

        {!configured ? (
          <AlertBanner tone="error" title="Máy chủ chưa hoàn tất cấu hình bảo mật">
            Biến môi trường xác thực chưa được thiết lập đầy đủ trên server. Vì an toàn dữ liệu, hệ thống từ chối truy cập cho đến khi quản trị viên cấu hình AUTH_USERNAME, AUTH_PASSWORD_HASH và SESSION_SECRET.
          </AlertBanner>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && <AlertBanner tone="error">{error}</AlertBanner>}

            <div className="space-y-1.5">
              <label htmlFor="auth-username" className="text-xs font-semibold block">
                Tên đăng nhập
              </label>
              <input
                id="auth-username"
                name="username"
                type="text"
                autoComplete="username"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full px-3 py-2.5 text-base rounded-md border border-[var(--border-strong)] bg-[var(--bg-canvas)]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="auth-password" className="text-xs font-semibold block">
                Mật khẩu
              </label>
              <input
                id="auth-password"
                name="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3 py-2.5 text-base rounded-md border border-[var(--border-strong)] bg-[var(--bg-canvas)]"
              />
            </div>

            <Button type="submit" disabled={submitting} className="w-full justify-center py-2.5 text-base">
              {submitting ? "Đang xác thực..." : "Đăng nhập"}
            </Button>
          </form>
        )}
      </Card>
    </div>
  );
}
