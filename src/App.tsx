import { lazy, Suspense, type ComponentType } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Shell } from "./features/Shell";
import { Today } from "./features/Today";
import { Head, Loading, Page } from "./ui/kit";
import { LookupProvider } from "./ui/Lookup";

const page = <K extends string>(load: () => Promise<Record<K, ComponentType>>, name: K) =>
  lazy(() => load().then((m) => ({ default: m[name] })));

const words = () => import("./features/Words");
const review = () => import("./features/Review");

const Learn = page(() => import("./features/Learn"), "Learn");
const UnitPage = page(() => import("./features/UnitPage"), "UnitPage");
const Words = page(words, "Words");
const WordPage = page(words, "WordPage");
const CommonWords = page(words, "CommonWords");
const ReviewHome = page(review, "ReviewHome");
const ReviewSession = page(review, "ReviewSession");
const Saved = page(review, "Saved");
const Mistakes = page(review, "Mistakes");

function NotFound() {
  return (
    <Page>
      <Head title="Không có trang này">Đường dẫn có thể đã đổi trong bản mới. <a className="link" href="/">Về trang Hôm nay</a></Head>
    </Page>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <LookupProvider>
        <Shell>
          <Suspense fallback={<Page><Loading /></Page>}>
            <Routes>
              <Route path="/" element={<Today />} />
              <Route path="/learn" element={<Learn />} />
              <Route path="/learn/:id" element={<UnitPage />} />
              <Route path="/words" element={<Words />} />
              <Route path="/words/thong-dung" element={<CommonWords />} />
              <Route path="/words/thong-dung/:band" element={<CommonWords />} />
              <Route path="/words/:id" element={<WordPage />} />
              <Route path="/review" element={<ReviewHome />} />
              <Route path="/review/session" element={<ReviewSession />} />
              <Route path="/saved" element={<Saved />} />
              <Route path="/saved/so-loi" element={<Mistakes />} />
              <Route path="/today" element={<Navigate to="/" replace />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </Shell>
      </LookupProvider>
    </BrowserRouter>
  );
}
