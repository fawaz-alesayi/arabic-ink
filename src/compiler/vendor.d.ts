declare module "bidi-js" {
  interface Embeddings {
    levels: Uint8Array;
    paragraphs: { start: number; end: number; level: number }[];
  }
  export default function bidiFactory(): {
    getEmbeddingLevels(text: string, direction?: "ltr" | "rtl"): Embeddings;
    getReorderedIndices(
      text: string,
      embeddings: Embeddings,
      start?: number,
      end?: number,
    ): number[];
  };
}
declare module "wawoff2" {
  export function decompress(input: Uint8Array): Promise<Uint8Array>;
  export function compress(input: Uint8Array): Promise<Uint8Array>;
}
