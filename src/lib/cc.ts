/**
 * Tên giấy phép thành địa chỉ bản giấy phép: "CC BY-SA 4.0", "CC BY 3.0 br", "CC0".
 * Ảnh thuộc phạm vi công cộng không có giấy phép nên không có địa chỉ.
 */
export const ccLink = (name: string): string | null => {
  if (/^public domain$/i.test(name)) return null;
  if (/^cc0/i.test(name)) return "https://creativecommons.org/publicdomain/zero/1.0/";
  const [kind = "", version = "", place] = name.replace(/^CC /i, "").toLowerCase().split(" ");
  return `https://creativecommons.org/licenses/${kind}/${version}/${place ? `${place}/` : ""}`;
};

export interface Credit {
  author: string;
  license: string;
  url: string;
}
