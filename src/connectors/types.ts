export interface SourceDocument {
  path: string;
  content: string;
  lastUpdatedAt?: string | null;
}

export interface SourceConnector {
  readonly kind: string;
  listPaths(ref: string): Promise<string[]>;
  readFile(path: string, ref: string): Promise<string | null>;
  readFilesBatch(paths: string[], ref: string): Promise<SourceDocument[]>;
}

export interface TargetDocumentRef {
  externalId: string;
  title: string;
  folderId?: string;
}

export interface TargetConnector {
  readonly kind: string;
  ensureContainer(name: string, existingId?: string | null): Promise<string>;
  createDocument(title: string, containerId: string): Promise<TargetDocumentRef>;
  updateDocumentInPlace(externalId: string, markdown: string): Promise<void>;
}
