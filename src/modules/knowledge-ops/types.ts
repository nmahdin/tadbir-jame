/* ==================== TADBIR Comprehensive — Notes, DAM & Content 2.0 Domain Types ==================== */
/* Strictly separated domains sharing the unified schema-versioned localStorage repository (schemaVersion 13) */

/* -------------------- Shared Structured Document Authoring Model (XSS-Safe) -------------------- */

export type StructuredBlockType =
  | 'heading'
  | 'paragraph'
  | 'bullet_list'
  | 'numbered_list'
  | 'checklist'
  | 'quote'
  | 'table'
  | 'code'
  | 'callout'
  | 'internal_link'
  | 'asset_ref';

export interface StructuredChecklistItem {
  id: string;
  text: string;
  checked: boolean;
  checkedAt?: string | null;
  linkedTaskId?: string | null;
}

export interface StructuredBlock {
  id: string;
  type: StructuredBlockType;
  level?: 1 | 2 | 3; // for heading
  text?: string; // for heading, paragraph, quote, code, callout
  items?: string[]; // for bullet_list, numbered_list
  checklistItems?: StructuredChecklistItem[]; // for checklist
  headers?: string[]; // for table
  rows?: string[][]; // for table
  language?: string; // for code
  tone?: 'info' | 'warning' | 'success'; // for callout
  targetNoteId?: string; // for internal_link
  linkLabel?: string; // for internal_link
  assetId?: string; // for asset_ref
  assetVersionId?: string | null; // optional pinned asset version
  caption?: string; // for asset_ref
}

export interface StructuredDocument {
  format: 'tadbir_blocks_v1';
  blocks: StructuredBlock[];
}

/* ==================== PART I: NOTES (KNOWLEDGE WORKSPACE) ==================== */

export type NoteType =
  | 'general'
  | 'meeting'
  | 'research'
  | 'reference'
  | 'checklist'
  | 'project'
  | 'learning'
  | 'reusable_knowledge';

export type NoteStatus =
  | 'draft'
  | 'active'
  | 'in_review'
  | 'changes_requested'
  | 'approved_internal'
  | 'archived';

export type NoteVisibility = 'private' | 'shared_selected' | 'workspace';

export interface Note {
  id: string;
  workspaceId: string;
  noteCode: string;
  ownerUserId: string;
  ownerName: string;
  notebookId: string | null;
  title: string;
  noteType: NoteType;
  status: NoteStatus;
  visibility: NoteVisibility;
  currentRevisionId: string;
  categoryId: string | null;
  isPinned: boolean;
  isFavorite: boolean;
  customFields: Record<string, string>;
  /** Optional non-authoritative source references */
  linkedMeetingId?: string | null;
  linkedProjectId?: string | null;
  linkedCampaignId?: string | null;
  createdByUserId: string;
  createdAt: string;
  updatedAt: string;
  archivedAt: string | null;
}

export interface NoteRevision {
  id: string;
  workspaceId: string;
  noteId: string;
  versionNumber: number;
  titleSnapshot: string;
  contentSnapshot: StructuredDocument;
  createdByUserId: string;
  createdByName: string;
  createdAt: string;
  changeSummary: string;
  restoredFromRevisionId?: string | null;
}

export interface Notebook {
  id: string;
  workspaceId: string;
  name: string;
  description: string;
  parentNotebookId: string | null;
  ownerUserId: string;
  ownerName: string;
  visibility: NoteVisibility;
  status: 'active' | 'archived';
  archivedNotePolicy?: 'keep_visible_flagged' | 'move_to_unassigned';
  createdAt: string;
  archivedAt: string | null;
}

export interface NoteCollection {
  id: string;
  workspaceId: string;
  name: string;
  description: string;
  ownerUserId: string;
  status: 'active' | 'archived';
  createdAt: string;
}

export interface NoteCollectionMembership {
  id: string;
  workspaceId: string;
  collectionId: string;
  noteId: string;
  addedAt: string;
}

export interface NoteCategory {
  id: string;
  workspaceId: string;
  name: string;
  description: string;
}

export interface NoteTag {
  id: string;
  workspaceId: string;
  name: string;
  normalizedKey: string;
  scope: 'workspace' | 'personal';
  ownerUserId: string | null;
  createdAt: string;
}

export interface NoteTagAssignment {
  id: string;
  workspaceId: string;
  noteId: string;
  tagId: string;
  assignedAt: string;
}

export type NoteLinkRelationshipType =
  | 'references'
  | 'related_to'
  | 'supports'
  | 'continuation_of'
  | 'parent_child'
  | 'source_for_content';

export interface NoteLink {
  id: string;
  workspaceId: string;
  sourceNoteId: string;
  targetNoteId: string;
  relationshipType: NoteLinkRelationshipType;
  createdAt: string;
}

export interface NoteComment {
  id: string;
  workspaceId: string;
  noteId: string;
  parentCommentId: string | null;
  authorUserId: string;
  authorName: string;
  content: string;
  status: 'open' | 'resolved';
  createdAt: string;
  updatedAt: string;
}

export type NoteShareRole = 'viewer' | 'commenter' | 'editor';

export interface NoteShare {
  id: string;
  workspaceId: string;
  noteId: string;
  targetUserId: string;
  targetUserName: string;
  role: NoteShareRole;
  grantedByUserId: string;
  grantedAt: string;
  revokedAt: string | null;
}

export interface NoteTemplate {
  id: string;
  workspaceId: string;
  name: string;
  description: string;
  noteType: NoteType;
  defaultCategoryId: string | null;
  defaultDocument: StructuredDocument;
  isSystem: boolean;
  createdAt: string;
}

export interface NoteReview {
  id: string;
  workspaceId: string;
  noteId: string;
  revisionId: string;
  reviewerUserId: string;
  reviewerName: string;
  decision: 'pending' | 'approved' | 'changes_requested' | 'rejected';
  comments: string;
  workflowInstanceId: string | null;
  createdAt: string;
  reviewedAt: string | null;
}

export interface NoteSavedFilter {
  id: string;
  workspaceId: string;
  ownerUserId: string;
  name: string;
  query: string;
  statusFilter: NoteStatus | 'all';
  typeFilter: NoteType | 'all';
  notebookId: string | 'all';
  tagId: string | 'all';
  createdAt: string;
}

export interface NoteAuditEvent {
  id: string;
  workspaceId: string;
  domain: 'notes';
  entityType: 'note' | 'notebook' | 'revision' | 'share' | 'review' | 'import_export';
  entityId: string;
  actorUserId: string;
  actorName: string;
  action: string;
  summary: string;
  timestamp: string;
}

/* ==================== PART II: DAM (DIGITAL ASSET MANAGEMENT) ==================== */

export type DigitalAssetType =
  | 'image'
  | 'video'
  | 'audio'
  | 'document'
  | 'spreadsheet'
  | 'presentation'
  | 'design_file'
  | 'archive'
  | 'other';

export type AssetLifecycleStatus =
  | 'draft_metadata'
  | 'pending_review'
  | 'approved'
  | 'restricted'
  | 'rejected'
  | 'archived';

export type AssetVisibility = 'private' | 'restricted' | 'team' | 'workspace';

export type AssetStorageProviderType =
  | 'metadata_registry_only'
  | 'browser_session_object_url'
  | 'external_provider_reference'
  | 'legacy_workspace_ref';

export type AssetAvailabilityStatus =
  | 'metadata_only'
  | 'browser_session_temporary'
  | 'provider_backed_accessible'
  | 'missing_or_unavailable'
  | 'archived';

export type MetadataProvenance = 'user_entered' | 'imported' | 'extracted' | 'unknown';

export interface AssetStorageProviderContract {
  providerType: AssetStorageProviderType;
  labelFa: string;
  supportsPersistentBinaryUpload: boolean;
  supportsBinaryDownload: boolean;
  limitationNoteFa: string;
}

export interface DigitalAsset {
  id: string;
  workspaceId: string;
  assetCode: string;
  title: string;
  description: string;
  assetType: DigitalAssetType;
  mimeType: string | null;
  fileExtension: string | null;
  /** Strictly known/supplied size in bytes, or null when unmeasured */
  fileSizeBytes: number | null;
  dimensionsLabel: string | null; // e.g. '1920x1080' only when known
  durationSeconds: number | null; // only when known
  language: string;
  creatorAttribution: string;
  sourceLabel: string;
  keywords: string[];
  metadataProvenance: MetadataProvenance;
  currentVersionId: string | null;
  ownerUserId: string;
  ownerName: string;
  folderId: string | null;
  categoryId: string | null;
  status: AssetLifecycleStatus;
  visibility: AssetVisibility;
  storageProviderType: AssetStorageProviderType;
  storageReference: string | null;
  availabilityStatus: AssetAvailabilityStatus;
  isFavorite: boolean;
  relatedProjectId?: string | null;
  relatedCampaignId?: string | null;
  createdAt: string;
  updatedAt: string;
  archivedAt: string | null;
}

export interface AssetVersion {
  id: string;
  workspaceId: string;
  assetId: string;
  versionNumber: number;
  storageProviderType: AssetStorageProviderType;
  storageReference: string | null;
  originalFilename: string;
  mimeType: string;
  fileSizeBytes: number | null;
  checksum: string | null;
  availabilityStatus: AssetAvailabilityStatus;
  changeSummary: string;
  createdByUserId: string;
  createdByName: string;
  createdAt: string;
}

export interface AssetFolder {
  id: string;
  workspaceId: string;
  name: string;
  parentFolderId: string | null;
  visibility: AssetVisibility;
  status: 'active' | 'archived';
  createdAt: string;
  archivedAt: string | null;
}

export interface AssetCategory {
  id: string;
  workspaceId: string;
  name: string;
  description: string;
}

export interface AssetSmartCollectionCriteria {
  assetType?: DigitalAssetType | 'all';
  categoryId?: string | 'all';
  tagId?: string | 'all';
  status?: AssetLifecycleStatus | 'all';
  expiringWithinDays?: number | null;
  ownerUserId?: string | 'all';
  campaignId?: string | 'all';
}

export interface AssetCollection {
  id: string;
  workspaceId: string;
  name: string;
  description: string;
  collectionKind: 'manual' | 'smart';
  criteria?: AssetSmartCollectionCriteria;
  ownerUserId: string;
  ownerName: string;
  status: 'active' | 'archived';
  createdAt: string;
}

export interface AssetCollectionMembership {
  id: string;
  workspaceId: string;
  collectionId: string;
  assetId: string;
  addedAt: string;
}

export interface AssetMetadataDefinition {
  id: string;
  workspaceId: string;
  fieldKey: string;
  label: string;
  fieldType: 'text' | 'number' | 'date' | 'select';
  required: boolean;
  options?: string[];
}

export interface AssetMetadataValue {
  id: string;
  workspaceId: string;
  assetId: string;
  definitionId: string;
  value: string;
  provenance: MetadataProvenance;
}

export interface AssetTag {
  id: string;
  workspaceId: string;
  name: string;
  normalizedKey: string;
  groupLabel: string;
  createdAt: string;
}

export interface AssetTagAssignment {
  id: string;
  workspaceId: string;
  assetId: string;
  tagId: string;
  assignedAt: string;
}

export type AssetLicenseType =
  | 'internal_owned'
  | 'royalty_free_commercial'
  | 'editorial_only'
  | 'creative_commons'
  | 'time_limited_licensed'
  | 'restricted_confidential'
  | 'unknown_unverified';

export interface AssetRightsRecord {
  id: string;
  workspaceId: string;
  assetId: string;
  licenseType: AssetLicenseType;
  rightsHolder: string;
  usageScope: 'all_channels' | 'internal_only' | 'editorial_only' | 'campaign_specific' | 'restricted';
  allowedChannelTypes: ContentChannelType[];
  attributionRequired: boolean;
  attributionText: string;
  validFrom: string | null;
  validUntil: string | null;
  restrictions: string;
  status: 'active' | 'expiring_soon' | 'expired' | 'revoked';
  updatedByUserId: string;
  updatedByName: string;
  updatedAt: string;
}

export interface AssetReview {
  id: string;
  workspaceId: string;
  assetId: string;
  assetVersionId: string | null;
  reviewerUserId: string;
  reviewerName: string;
  decision: 'pending' | 'approved' | 'changes_requested' | 'rejected';
  comments: string;
  workflowInstanceId: string | null;
  createdAt: string;
  reviewedAt: string | null;
}

export type AssetUsageSourceModule =
  | 'notes'
  | 'content'
  | 'campaigns'
  | 'events'
  | 'competitions'
  | 'challenges'
  | 'projects'
  | 'tasks'
  | 'meetings'
  | 'forms'
  | 'crm'
  | 'hrm'
  | 'procurement';

export interface AssetUsageReference {
  id: string;
  workspaceId: string;
  assetId: string;
  assetVersionId: string | null;
  sourceModule: AssetUsageSourceModule;
  sourceEntityType: string;
  sourceEntityId: string;
  sourceEntityTitle: string;
  usageType: string;
  createdAt: string;
}

export interface AssetSavedSearch {
  id: string;
  workspaceId: string;
  ownerUserId: string;
  name: string;
  query: string;
  assetType: DigitalAssetType | 'all';
  status: AssetLifecycleStatus | 'all';
  availability: AssetAvailabilityStatus | 'all';
  createdAt: string;
}

export interface AssetAuditEvent {
  id: string;
  workspaceId: string;
  domain: 'dam';
  entityType: 'asset' | 'version' | 'folder' | 'collection' | 'rights' | 'review' | 'usage' | 'export';
  entityId: string;
  actorUserId: string;
  actorName: string;
  action: string;
  summary: string;
  timestamp: string;
}

/* ==================== PART III: CONTENT OPERATIONS ==================== */

export type ContentIdeaStatus =
  | 'new'
  | 'under_consideration'
  | 'accepted'
  | 'rejected'
  | 'converted'
  | 'archived';

export interface ContentIdea {
  id: string;
  workspaceId: string;
  ideaCode: string;
  title: string;
  description: string;
  sourceType: 'manual' | 'note' | 'campaign' | 'event' | 'meeting' | 'request';
  sourceId: string | null;
  sourceLabel: string | null;
  suggestedContentTypeId: string;
  suggestedChannelType: ContentChannelType;
  ownerUserId: string | null;
  ownerName: string;
  status: ContentIdeaStatus;
  rejectionReason?: string | null;
  convertedContentItemId: string | null;
  createdAt: string;
  updatedAt: string;
}

export type ContentEditorialStatus =
  | 'idea'
  | 'briefing'
  | 'draft'
  | 'in_production'
  | 'ready_for_review'
  | 'in_review'
  | 'changes_requested'
  | 'approved'
  | 'rejected'
  | 'archived';

export type ContentPublicationAggregateStatus =
  | 'not_scheduled'
  | 'scheduled'
  | 'partially_published'
  | 'published_simulated'
  | 'published_external_confirmed'
  | 'withdrawn';

export type ContentPriority = 'low' | 'medium' | 'high' | 'urgent';

export interface ContentType {
  id: string;
  workspaceId: string;
  key: string;
  name: string;
  description: string;
  requiresApprovalForPublish: boolean;
  requiresFeaturedAsset: boolean;
  recommendedMaxChars?: number | null;
}

export interface ContentCategory {
  id: string;
  workspaceId: string;
  name: string;
  pillarLabel: string;
}

export interface ContentItem {
  id: string;
  workspaceId: string;
  contentCode: string;
  title: string;
  summary: string;
  contentTypeId: string;
  categoryId: string | null;
  primaryOwnerUserId: string;
  primaryOwnerName: string;
  campaignId: string | null;
  projectId: string | null;
  eventId: string | null;
  sourceIdeaId: string | null;
  sourceNoteId: string | null;
  currentRevisionId: string;
  approvedRevisionId: string | null;
  editorialStatus: ContentEditorialStatus;
  publicationStatus: ContentPublicationAggregateStatus;
  priority: ContentPriority;
  visibility: 'editorial_team' | 'workspace';
  plannedPublicationAt: string | null;
  tags: string[];
  linkedTaskIds: string[];
  linkedNoteIds: string[];
  createdAt: string;
  updatedAt: string;
  archivedAt: string | null;
}

export interface ContentBrief {
  id: string;
  workspaceId: string;
  contentItemId: string;
  purpose: string;
  targetAudience: string;
  keyMessages: string;
  desiredOutcome: string;
  contentRequirements: string;
  relevantKeywords: string[];
  channelRequirements: string;
  references: string;
  dueAt: string;
  preparedByUserId: string;
  preparedByName: string;
  status: 'draft' | 'in_review' | 'changes_requested' | 'approved';
  updatedAt: string;
}

export interface ContentRevision {
  id: string;
  workspaceId: string;
  contentItemId: string;
  versionNumber: number;
  titleSnapshot: string;
  summarySnapshot: string;
  bodySnapshot: StructuredDocument;
  metadataSnapshot: {
    categoryId: string | null;
    tags: string[];
    contentTypeId: string;
  };
  isLockedApprovedSnapshot: boolean;
  createdByUserId: string;
  createdByName: string;
  createdAt: string;
  changeSummary: string;
  restoredFromRevisionId?: string | null;
}

export type ContentVariantType =
  | 'full_article'
  | 'social_summary'
  | 'newsletter_intro'
  | 'campaign_ad_copy'
  | 'event_announcement'
  | 'script_cut';

export interface ContentVariant {
  id: string;
  workspaceId: string;
  contentItemId: string;
  sourceRevisionId: string;
  targetChannelId: string | null;
  variantType: ContentVariantType;
  title: string;
  contentSnapshot: string;
  status: 'draft' | 'approved' | 'archived';
  createdAt: string;
  updatedAt: string;
}

export type ContentAssignmentRole =
  | 'content_owner'
  | 'writer'
  | 'editor'
  | 'reviewer'
  | 'approver'
  | 'designer'
  | 'publisher'
  | 'contributor';

export interface ContentAssignment {
  id: string;
  workspaceId: string;
  contentItemId: string;
  userId: string;
  userName: string;
  role: ContentAssignmentRole;
  assignedAt: string;
  dueAt: string | null;
  status: 'active' | 'completed' | 'reassigned';
}

export interface ContentReview {
  id: string;
  workspaceId: string;
  contentItemId: string;
  contentRevisionId: string;
  reviewerUserId: string;
  reviewerName: string;
  reviewType: 'editorial' | 'factual' | 'brand_legal' | 'final_approval';
  decision: 'approve' | 'request_changes' | 'reject' | 'abstain';
  comments: string;
  workflowInstanceId: string | null;
  reviewedAt: string;
}

export interface ContentChecklistCheck {
  id: string;
  label: string;
  required: boolean;
  checked: boolean;
  checkedByName: string | null;
  checkedAt: string | null;
}

export interface ContentEditorialChecklist {
  id: string;
  workspaceId: string;
  contentItemId: string;
  items: ContentChecklistCheck[];
  updatedAt: string;
}

export type ContentChannelType =
  | 'website'
  | 'blog'
  | 'social_platform'
  | 'newsletter'
  | 'internal_portal'
  | 'event'
  | 'other';

export interface ContentChannel {
  id: string;
  workspaceId: string;
  name: string;
  channelType: ContentChannelType;
  status: 'active' | 'paused' | 'archived';
  configurationMetadata: {
    audienceLabel?: string;
    maxCharHint?: number;
    requiresRightsCheck: boolean;
    integrationState: 'organizational_target_only';
  };
  createdAt: string;
}

export type PublicationPlanStatus = 'planned' | 'ready' | 'completed' | 'missed' | 'cancelled';

export interface ContentPublicationPlan {
  id: string;
  workspaceId: string;
  contentItemId: string;
  contentRevisionId: string | null;
  targetChannelId: string;
  plannedAt: string; // YYYY-MM-DD or YYYY-MM-DDTHH:mm
  timezone: string;
  assignedPublisherUserId: string | null;
  assignedPublisherName: string;
  status: PublicationPlanStatus;
  /** Authoritative link to Calendar projection */
  calendarEntryId: string | null;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export type ContentPublicationMode =
  | 'simulated'
  | 'manual_external_confirmed'
  | 'verified_provider_backed';

export type ContentPublicationRecordStatus =
  | 'planned'
  | 'ready'
  | 'simulated_published'
  | 'externally_reported_published'
  | 'verified_published'
  | 'failed'
  | 'withdrawn'
  | 'cancelled';

export interface ContentPublication {
  id: string;
  workspaceId: string;
  contentItemId: string;
  contentRevisionId: string;
  channelId: string;
  publicationPlanId: string | null;
  publicationMode: ContentPublicationMode;
  status: ContentPublicationRecordStatus;
  publishedAt: string | null;
  externalReference: string | null;
  evidenceNote: string;
  recordedByUserId: string;
  recordedByName: string;
  withdrawnAt: string | null;
  withdrawalReason: string | null;
  createdAt: string;
}

export type ContentAssetUsageRole =
  | 'featured_image'
  | 'inline_image'
  | 'video'
  | 'audio'
  | 'document_attachment'
  | 'supporting_reference'
  | 'design_source';

export interface ContentAssetLink {
  id: string;
  workspaceId: string;
  contentItemId: string;
  assetId: string;
  assetVersionId: string | null; // null = follow current version; string = pinned version
  usageRole: ContentAssetUsageRole;
  createdAt: string;
}

export type ContentMetricType =
  | 'views'
  | 'clicks'
  | 'engagements'
  | 'shares'
  | 'leads_attributed'
  | 'conversions_attributed';

export type ContentMetricSourceType = 'manual_import' | 'simulated' | 'verified_provider';

export interface ContentMetricRecord {
  id: string;
  workspaceId: string;
  publicationId: string;
  metricType: ContentMetricType;
  metricValue: number;
  measuredAt: string;
  sourceType: ContentMetricSourceType;
  sourceReference: string | null;
  recordedByUserId: string;
  recordedByName: string;
  dedupeKey?: string;
}

export interface ContentTemplate {
  id: string;
  workspaceId: string;
  name: string;
  description: string;
  contentTypeId: string;
  suggestedOutline: StructuredDocument;
  defaultBriefTemplate: {
    purpose: string;
    targetAudience: string;
    contentRequirements: string;
  };
  defaultChecklistLabels: string[];
  recommendedChannelType: ContentChannelType;
  isSystem: boolean;
  createdAt: string;
}

export interface ContentAuditEvent {
  id: string;
  workspaceId: string;
  domain: 'content';
  entityType:
    | 'idea'
    | 'content_item'
    | 'brief'
    | 'revision'
    | 'variant'
    | 'assignment'
    | 'review'
    | 'plan'
    | 'publication'
    | 'asset_link'
    | 'metric';
  entityId: string;
  actorUserId: string;
  actorName: string;
  action: string;
  summary: string;
  timestamp: string;
}

/* ==================== SHARED CROSS-MODULE & MIGRATION TYPES ==================== */

export interface KnowledgeOpsMigrationRecord {
  fromVersion: number;
  toVersion: number;
  migratedAt: string;
  preservedRecordsCount: number;
  catalogedLegacyAssetRefsCount: number;
  notes: string[];
}

export interface KnowledgeOpsSettings {
  workspaceId: string;
  noteRevisionRetentionLimit: number;
  requireNoteReviewBeforeInternalApprove: boolean;
  requireRightsCheckBeforePublish: boolean;
  allowSimulatedPublications: boolean;
  defaultTimezone: string;
  demoReferenceDate: string; // YYYY-MM-DD
}

export interface KnowledgeOpsRepositorySlice {
  // Notes
  koNotebooks: Notebook[];
  koNotes: Note[];
  koNoteRevisions: NoteRevision[];
  koNoteCollections: NoteCollection[];
  koNoteCollectionMemberships: NoteCollectionMembership[];
  koNoteCategories: NoteCategory[];
  koNoteTags: NoteTag[];
  koNoteTagAssignments: NoteTagAssignment[];
  koNoteLinks: NoteLink[];
  koNoteComments: NoteComment[];
  koNoteShares: NoteShare[];
  koNoteTemplates: NoteTemplate[];
  koNoteReviews: NoteReview[];
  koNoteSavedFilters: NoteSavedFilter[];
  koNoteAuditEvents: NoteAuditEvent[];

  // DAM
  koAssetFolders: AssetFolder[];
  koAssets: DigitalAsset[];
  koAssetVersions: AssetVersion[];
  koAssetCategories: AssetCategory[];
  koAssetCollections: AssetCollection[];
  koAssetCollectionMemberships: AssetCollectionMembership[];
  koAssetMetadataDefinitions: AssetMetadataDefinition[];
  koAssetMetadataValues: AssetMetadataValue[];
  koAssetTags: AssetTag[];
  koAssetTagAssignments: AssetTagAssignment[];
  koAssetRights: AssetRightsRecord[];
  koAssetReviews: AssetReview[];
  koAssetUsageRefs: AssetUsageReference[];
  koAssetSavedSearches: AssetSavedSearch[];
  koAssetAuditEvents: AssetAuditEvent[];

  // Content Operations
  koContentTypes: ContentType[];
  koContentCategories: ContentCategory[];
  koContentIdeas: ContentIdea[];
  koContentItems: ContentItem[];
  koContentBriefs: ContentBrief[];
  koContentRevisions: ContentRevision[];
  koContentVariants: ContentVariant[];
  koContentAssignments: ContentAssignment[];
  koContentReviews: ContentReview[];
  koContentChecklists: ContentEditorialChecklist[];
  koContentChannels: ContentChannel[];
  koContentPublicationPlans: ContentPublicationPlan[];
  koContentPublications: ContentPublication[];
  koContentAssetLinks: ContentAssetLink[];
  koContentMetrics: ContentMetricRecord[];
  koContentTemplates: ContentTemplate[];
  koContentAuditEvents: ContentAuditEvent[];

  // Governance & Migration
  koSettingsByWorkspace: Record<string, KnowledgeOpsSettings>;
  koMigrationHistory: KnowledgeOpsMigrationRecord[];
}

/* ==================== PERSIAN UI LABELS ==================== */

export const NOTE_TYPE_LABELS: Record<NoteType, string> = {
  general: 'یادداشت عمومی',
  meeting: 'یادداشت جلسه (غیررسمی)',
  research: 'پژوهش و تحقیق',
  reference: 'سند مرجع',
  checklist: 'یادداشت چک‌لیستی',
  project: 'یادداشت پروژه',
  learning: 'یادگیری و مطالعه',
  reusable_knowledge: 'دانش قابل استفاده مجدد',
};

export const NOTE_STATUS_LABELS: Record<NoteStatus, string> = {
  draft: 'پیش‌نویس',
  active: 'فعال',
  in_review: 'در انتظار بازبینی',
  changes_requested: 'نیازمند اصلاح',
  approved_internal: 'تأییدشده برای دانش داخلی',
  archived: 'بایگانی‌شده',
};

export const NOTE_VISIBILITY_LABELS: Record<NoteVisibility, string> = {
  private: 'خصوصی (فقط مالک)',
  shared_selected: 'اشتراک با افراد منتخب',
  workspace: 'قابل مشاهده در فضای کاری',
};

export const NOTE_LINK_LABELS: Record<NoteLinkRelationshipType, string> = {
  references: 'ارجاع می‌دهد به',
  related_to: 'مرتبط با',
  supports: 'پشتیبانِ',
  continuation_of: 'ادامهٔ',
  parent_child: 'زیرمجموعهٔ',
  source_for_content: 'منبع تولید محتوا',
};

export const ASSET_TYPE_LABELS: Record<DigitalAssetType, string> = {
  image: 'تصویر',
  video: 'ویدیو',
  audio: 'صوت',
  document: 'سند متنی / PDF',
  spreadsheet: 'صفحه‌گسترده',
  presentation: 'ارائه (اسلاید)',
  design_file: 'فایل طراحی',
  archive: 'فایل فشرده',
  other: 'سایر',
};

export const ASSET_STATUS_LABELS: Record<AssetLifecycleStatus, string> = {
  draft_metadata: 'پیش‌نویس فراداده',
  pending_review: 'در انتظار بررسی',
  approved: 'تأییدشده',
  restricted: 'دارای محدودیت مصرف',
  rejected: 'ردشده',
  archived: 'بایگانی‌شده',
};

export const ASSET_AVAILABILITY_LABELS: Record<AssetAvailabilityStatus, string> = {
  metadata_only: 'فقط فراداده (فایل باینری ذخیره نشده)',
  browser_session_temporary: 'موقت در نشست فعلی مرورگر',
  provider_backed_accessible: 'متصل به ذخیره‌ساز معتبر',
  missing_or_unavailable: 'فایل در دسترس نیست / مفقود',
  archived: 'بایگانی‌شده',
};

export const ASSET_LICENSE_LABELS: Record<AssetLicenseType, string> = {
  internal_owned: 'مالکیت داخلی سازمان',
  royalty_free_commercial: 'مجوز تجاری بدون حق امتیاز',
  editorial_only: 'صرفاً مصرف تحریریه (غیراعلانی)',
  creative_commons: 'کریتیو کامنز (نیازمند ارجاع)',
  time_limited_licensed: 'مجوز زمان‌دار',
  restricted_confidential: 'محرمانه و محدود',
  unknown_unverified: 'نامشخص / بررسی‌نشده',
};

export const CONTENT_IDEA_STATUS_LABELS: Record<ContentIdeaStatus, string> = {
  new: 'ایده جدید',
  under_consideration: 'در حال بررسی',
  accepted: 'پذیرفته‌شده',
  rejected: 'ردشده',
  converted: 'تبدیل‌شده به محتوا',
  archived: 'بایگانی‌شده',
};

export const CONTENT_EDITORIAL_STATUS_LABELS: Record<ContentEditorialStatus, string> = {
  idea: 'ایده اولیه',
  briefing: 'تدوین بریف',
  draft: 'پیش‌نویس',
  in_production: 'در حال تولید',
  ready_for_review: 'آماده بازبینی',
  in_review: 'در حال بازبینی تحریریه',
  changes_requested: 'نیازمند اصلاح',
  approved: 'تأییدشده (نسخه قفل)',
  rejected: 'ردشده',
  archived: 'بایگانی‌شده',
};

export const CONTENT_PUBLICATION_STATUS_LABELS: Record<ContentPublicationAggregateStatus, string> = {
  not_scheduled: 'زمان‌بندی‌نشده',
  scheduled: 'زمان‌بندی‌شده',
  partially_published: 'انتشار جزئی در کانال‌ها',
  published_simulated: 'منتشرشده (شبیه‌سازی‌شده)',
  published_external_confirmed: 'منتشرشده (تأیید دستی بیرونی)',
  withdrawn: 'برداشته‌شده (Withdrawn)',
};

export const CONTENT_CHANNEL_TYPE_LABELS: Record<ContentChannelType, string> = {
  website: 'وب‌سایت',
  blog: 'وبلاگ',
  social_platform: 'شبکه اجتماعی',
  newsletter: 'خبرنامه',
  internal_portal: 'پورتال داخلی',
  event: 'رویداد',
  other: 'سایر کانال‌ها',
};

export const CONTENT_PUBLICATION_MODE_LABELS: Record<ContentPublicationMode, string> = {
  simulated: 'شبیه‌سازی‌شده (آزمایشی)',
  manual_external_confirmed: 'تأیید دستی انتشار بیرونی',
  verified_provider_backed: 'تأییدشده از طریق درگاه سرویس',
};

export const CONTENT_PUBLICATION_RECORD_STATUS_LABELS: Record<ContentPublicationRecordStatus, string> = {
  planned: 'برنامه‌ریزی‌شده',
  ready: 'آماده انتشار',
  simulated_published: 'منتشرشده (شبیه‌سازی)',
  externally_reported_published: 'منتشرشده (گزارش دستی بیرونی)',
  verified_published: 'منتشرشده (تأیید درگاه)',
  failed: 'ناموفق',
  withdrawn: 'لغو انتشار (Withdrawn)',
  cancelled: 'لغوشده',
};

export const CONTENT_ROLE_LABELS: Record<ContentAssignmentRole, string> = {
  content_owner: 'مالک محتوا',
  writer: 'نویسنده',
  editor: 'ویراستار',
  reviewer: 'بازبین',
  approver: 'تأییدکننده نهایی',
  designer: 'طراح',
  publisher: 'مسئول انتشار',
  contributor: 'همکار تولید',
};

export const CONTENT_ASSET_ROLE_LABELS: Record<ContentAssetUsageRole, string> = {
  featured_image: 'تصویر شاخص',
  inline_image: 'تصویر درون‌متنی',
  video: 'ویدیو',
  audio: 'فایل صوتی',
  document_attachment: 'سند پیوست',
  supporting_reference: 'مرجع پشتیبان',
  design_source: 'فایل منبع طراحی',
};

export const CONTENT_METRIC_LABELS: Record<ContentMetricType, string> = {
  views: 'بازدید',
  clicks: 'کلیک',
  engagements: 'تعامل',
  shares: 'اشتراک‌گذاری',
  leads_attributed: 'سرنخ منتسب',
  conversions_attributed: 'تبدیل منتسب',
};

export const STORAGE_PROVIDER_CONTRACTS: Record<AssetStorageProviderType, AssetStorageProviderContract> = {
  metadata_registry_only: {
    providerType: 'metadata_registry_only',
    labelFa: 'ثبت فراداده محلی (بدون فایل باینری)',
    supportsPersistentBinaryUpload: false,
    supportsBinaryDownload: false,
    limitationNoteFa:
      'در نسخه مرورگر-محور فعلی، فایل‌های سنگین در localStorage ذخیره نمی‌شوند و فقط فراداده، نسخه، حقوق مصرف و ارجاعات ثبت می‌گردد.',
  },
  browser_session_object_url: {
    providerType: 'browser_session_object_url',
    labelFa: 'پیش‌نمایش موقت نشست مرورگر (Blob URL)',
    supportsPersistentBinaryUpload: false,
    supportsBinaryDownload: true,
    limitationNoteFa:
      'دسترسی به بایت‌های فایل صرفاً تا زمان بسته نشدن یا بازآوری (Refresh) مرورگر معتبر است و ذخیره‌سازی دائمی محسوب نمی‌شود.',
  },
  external_provider_reference: {
    providerType: 'external_provider_reference',
    labelFa: 'ارجاع ذخیره‌ساز بیرونی (آماده اتصال سرور)',
    supportsPersistentBinaryUpload: false,
    supportsBinaryDownload: false,
    limitationNoteFa:
      'شناسه ارجاع ثبت شده اما دریافت باینری نیازمند اتصال به سرویس ذخیره‌ساز سروری (Object Storage) است.',
  },
  legacy_workspace_ref: {
    providerType: 'legacy_workspace_ref',
    labelFa: 'ارجاع مهاجرت‌شده از ماژول‌های قبلی',
    supportsPersistentBinaryUpload: false,
    supportsBinaryDownload: false,
    limitationNoteFa:
      'این دارایی به‌صورت خودکار از ارجاعات فایلی ماژول‌های HRM/رویداد/رقابت شناسایی و فهرست‌برداری شده است (فقط فراداده).',
  },
};
