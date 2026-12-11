import {
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";

export interface PrivateStorageProvider {
  putObject(params: {
    key: string;
    body: Buffer;
    contentType: string;
    sha256: string;
  }): Promise<void>;

  getObject(key: string): Promise<Buffer>;
}

class S3PrivateStorageProvider implements PrivateStorageProvider {
  private readonly client: S3Client;
  private readonly bucket: string;

  constructor() {
    const bucket = process.env.STORAGE_BUCKET;
    const accessKeyId = process.env.STORAGE_ACCESS_KEY_ID;
    const secretAccessKey = process.env.STORAGE_SECRET_ACCESS_KEY;

    if (!bucket || !accessKeyId || !secretAccessKey || accessKeyId === "CHANGE_ME") {
      throw new Error(
        "Private object storage is not configured. Set STORAGE_BUCKET, STORAGE_ACCESS_KEY_ID, and STORAGE_SECRET_ACCESS_KEY."
      );
    }

    this.bucket = bucket;
    this.client = new S3Client({
      region: process.env.STORAGE_REGION || "us-east-1",
      endpoint: process.env.STORAGE_ENDPOINT || undefined,
      forcePathStyle: Boolean(process.env.STORAGE_ENDPOINT),
      credentials: {
        accessKeyId,
        secretAccessKey,
      },
    });
  }

  async putObject(params: {
    key: string;
    body: Buffer;
    contentType: string;
    sha256: string;
  }): Promise<void> {
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: params.key,
        Body: params.body,
        ContentType: params.contentType,
        Metadata: { sha256: params.sha256 },
      })
    );
  }

  async getObject(key: string): Promise<Buffer> {
    const response = await this.client.send(
      new GetObjectCommand({
        Bucket: this.bucket,
        Key: key,
      })
    );

    if (!response.Body) {
      throw new Error("Stored object body is empty.");
    }

    const bytes = await response.Body.transformToByteArray();
    return Buffer.from(bytes);
  }
}

let cachedProvider: PrivateStorageProvider | null = null;

export function getPrivateStorageProvider(): PrivateStorageProvider {
  if (!cachedProvider) {
    cachedProvider = new S3PrivateStorageProvider();
  }
  return cachedProvider;
}
