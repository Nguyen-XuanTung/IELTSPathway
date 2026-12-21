import { ccLink, type Credit } from "@/lib/cc";

/** Dòng ghi nguồn dưới ảnh: tác giả dẫn tới trang ảnh gốc, giấy phép dẫn tới văn bản giấy phép. */
export function PhotoCredit({ credit, className = "" }: { credit: Credit; className?: string }) {
  const href = ccLink(credit.license);
  const license = /^public domain$/i.test(credit.license) ? "phạm vi công cộng" : credit.license;
  return (
    <figcaption className={`mt-1 text-sm text-soft ${className}`}>
      Ảnh: <a className="hover:underline" href={credit.url} target="_blank" rel="noreferrer">{credit.author}</a>, {href ? <a className="hover:underline" href={href} target="_blank" rel="noreferrer">{license}</a> : license}
    </figcaption>
  );
}
