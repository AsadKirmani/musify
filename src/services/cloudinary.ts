export interface CloudinaryUploadResult {
  url: string;
  publicId: string;
  duration?: number;
}

interface CloudinaryApiResponse {
  secure_url?: string;
  public_id?: string;
  duration?: number;
  error?: {
    message?: string;
  };
}

export function uploadToCloudinary(
  file: Blob | File,
  resourceType: "image" | "video",
  onProgress?: (percent: number) => void,
): Promise<CloudinaryUploadResult> {
  const cloudName = String(
    import.meta.env.VITE_CLOUDINARY_CLOUD_NAME ?? "",
  ).trim();
  const uploadPreset = String(
    import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET ?? "",
  ).trim();

  if (!cloudName || !uploadPreset) {
    return Promise.reject(
      new Error("Cloudinary environment variables missing hain."),
    );
  }

  const endpoint = `https://api.cloudinary.com/v1_1/${cloudName}/${resourceType}/upload`;
  const formData = new FormData();
  formData.append("file", file);
  formData.append("upload_preset", uploadPreset);

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", endpoint);

    xhr.upload.onprogress = (event: ProgressEvent) => {
      if (event.lengthComputable && onProgress) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onload = () => {
      let data: CloudinaryApiResponse = {};
      try {
        data = JSON.parse(xhr.responseText) as CloudinaryApiResponse;
      } catch {
        // Non-JSON response fallback
      }

      if (xhr.status < 200 || xhr.status >= 300) {
        const message =
          data.error?.message || `Upload fail ho gaya (HTTP ${xhr.status}).`;
        reject(new Error(message));
        return;
      }

      if (!data.secure_url || !data.public_id) {
        reject(
          new Error(
            "Cloudinary response mein secure_url ya public_id nahi mila.",
          ),
        );
        return;
      }

      const result: CloudinaryUploadResult = {
        url: data.secure_url,
        publicId: data.public_id,
      };
      if (typeof data.duration === "number" && Number.isFinite(data.duration)) {
        result.duration = data.duration;
      }

      resolve(result);
    };

    xhr.onerror = () => {
      reject(new Error("Network error: Cloudinary se connect nahi ho paya."));
    };

    xhr.onabort = () => {
      reject(new Error("Upload cancel ho gaya."));
    };

    xhr.send(formData);
  });
}
