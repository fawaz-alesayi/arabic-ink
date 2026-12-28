"use client";
import { useEffect, useState } from "react";
import { loadInk } from "arabic-ink";
import { ArabicInk } from "arabic-ink/react";
export default function Heading() {
  const [asset, set] = useState(null);
  useEffect(() => {
    const c = new AbortController();
    loadInk("/primary.json", { signal: c.signal })
      .then(set)
      .catch((e) => {
        if (!c.signal.aborted) throw e;
      });
    return () => c.abort();
  }, []);
  return (
    <h1>
      {asset ? (
        <ArabicInk asset={asset} options={{ progress: 0.75 }} />
      ) : (
        "نكتب بالعربية"
      )}
    </h1>
  );
}
