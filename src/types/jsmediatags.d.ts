declare module "jsmediatags/dist/jsmediatags.min.js" {
  export interface JsMediaTagsPicture {
    format: string;
    data: number[];
  }

  export interface JsMediaTagsResult {
    tags: {
      title?: string;
      artist?: string;
      album?: string;
      year?: string;
      track?: string;
      picture?: JsMediaTagsPicture;
    };
  }

  export interface JsMediaTagsReader {
    read(
      file: File | Blob,
      callbacks: {
        onSuccess: (tag: JsMediaTagsResult) => void;
        onError: (error: unknown) => void;
      },
    ): void;
  }

  const jsmediatags: JsMediaTagsReader;
  export default jsmediatags;
}
