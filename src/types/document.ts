export type DocumentCategory =
  | 'Flight Ticket'
  | 'Hotel Confirmation'
  | 'Passport / ID'
  | 'Visa / Insurance'
  | 'Train / Bus'
  | 'Other';

export interface LockerDocument {
  id: string;
  tripId?: string;
  title: string;
  category: DocumentCategory;
  referenceNumber?: string;
  fileName: string;
  mimeType: string;
  fileSize?: number;
  localUri: string;
  isImage: boolean;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}
