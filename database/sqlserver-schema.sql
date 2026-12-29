-- =============================================================================
-- DataSnipper for Excel — Production SQL Server Schema Blueprint (T-SQL)
-- Supports: Microsoft Entra ID SSO, RBAC, User-Scoped Workpaper Sets,
--           Team Sharing, Snip Audit Trail, and Encrypted System Settings.
-- =============================================================================

CREATE TABLE dbo.Users (
    UserId          UNIQUEIDENTIFIER NOT NULL PRIMARY KEY DEFAULT NEWSEQUENTIALID(),
    EntraObjectId   NVARCHAR(128)    NULL UNIQUE,
    Email           NVARCHAR(256)    NOT NULL UNIQUE,
    DisplayName     NVARCHAR(200)    NOT NULL,
    Role            NVARCHAR(32)     NOT NULL CHECK (Role IN ('admin', 'auditor', 'reviewer')),
    IsActive        BIT              NOT NULL DEFAULT 1,
    CreatedAt       DATETIME2(3)     NOT NULL DEFAULT SYSUTCDATETIME(),
    LastLoginAt     DATETIME2(3)     NULL
);

CREATE TABLE dbo.WorkpaperSets (
    WorkpaperSetId  UNIQUEIDENTIFIER NOT NULL PRIMARY KEY DEFAULT NEWSEQUENTIALID(),
    Name            NVARCHAR(255)    NOT NULL,
    OwnerUserId     UNIQUEIDENTIFIER NOT NULL FOREIGN KEY REFERENCES dbo.Users(UserId),
    SignOffStatus   NVARCHAR(32)     NOT NULL DEFAULT 'Draft'
                    CHECK (SignOffStatus IN ('Draft', 'In Review', 'Signed Off')),
    PreparedBy      NVARCHAR(200)    NULL,
    ReviewedBy      NVARCHAR(200)    NULL,
    SignedOffAt     DATETIME2(3)     NULL,
    ReviewNotes     NVARCHAR(MAX)    NULL,
    WorkbookJson    NVARCHAR(MAX)    NOT NULL, -- Sheets, cells, formulas, formatting
    CreatedAt       DATETIME2(3)     NOT NULL DEFAULT SYSUTCDATETIME(),
    UpdatedAt       DATETIME2(3)     NOT NULL DEFAULT SYSUTCDATETIME()
);
CREATE INDEX IX_WorkpaperSets_Owner ON dbo.WorkpaperSets (OwnerUserId, UpdatedAt DESC);

CREATE TABLE dbo.WorkpaperShares (
    ShareId         UNIQUEIDENTIFIER NOT NULL PRIMARY KEY DEFAULT NEWSEQUENTIALID(),
    WorkpaperSetId  UNIQUEIDENTIFIER NOT NULL FOREIGN KEY REFERENCES dbo.WorkpaperSets(WorkpaperSetId) ON DELETE CASCADE,
    SharedWithUserId UNIQUEIDENTIFIER NOT NULL FOREIGN KEY REFERENCES dbo.Users(UserId),
    AccessLevel     NVARCHAR(16)     NOT NULL CHECK (AccessLevel IN ('edit', 'review', 'view')),
    SharedByUserId  UNIQUEIDENTIFIER NOT NULL FOREIGN KEY REFERENCES dbo.Users(UserId),
    SharedAt        DATETIME2(3)     NOT NULL DEFAULT SYSUTCDATETIME(),
    CONSTRAINT UQ_WorkpaperShare UNIQUE (WorkpaperSetId, SharedWithUserId)
);

CREATE TABLE dbo.Documents (
    DocumentId      UNIQUEIDENTIFIER NOT NULL PRIMARY KEY DEFAULT NEWSEQUENTIALID(),
    WorkpaperSetId  UNIQUEIDENTIFIER NOT NULL FOREIGN KEY REFERENCES dbo.WorkpaperSets(WorkpaperSetId) ON DELETE CASCADE,
    FileName        NVARCHAR(300)    NOT NULL,
    MimeType        NVARCHAR(128)    NOT NULL,
    BlobStorageUri  NVARCHAR(1000)   NOT NULL, -- Azure Blob / MinIO / Network Share path
    FileSha256      CHAR(64)         NOT NULL,
    PageCount       INT              NOT NULL DEFAULT 1,
    HasTextLayer    BIT              NOT NULL DEFAULT 0,
    UploadedBy      UNIQUEIDENTIFIER NOT NULL FOREIGN KEY REFERENCES dbo.Users(UserId),
    UploadedAt      DATETIME2(3)     NOT NULL DEFAULT SYSUTCDATETIME()
);

CREATE TABLE dbo.SnipLinks (
    SnipId          UNIQUEIDENTIFIER NOT NULL PRIMARY KEY DEFAULT NEWSEQUENTIALID(),
    WorkpaperSetId  UNIQUEIDENTIFIER NOT NULL FOREIGN KEY REFERENCES dbo.WorkpaperSets(WorkpaperSetId) ON DELETE CASCADE,
    SheetId         NVARCHAR(100)    NOT NULL,
    CellKey         NVARCHAR(16)     NOT NULL,
    SnipType        NVARCHAR(24)     NOT NULL CHECK (SnipType IN ('text', 'sum', 'validation', 'exception', 'table')),
    SourceMethod    NVARCHAR(32)     NOT NULL,
    RegionsJson     NVARCHAR(MAX)    NOT NULL, -- DocumentId, PageIndex, NormalizedRect, ExtractedText
    AuditorNote     NVARCHAR(1000)   NULL,
    CreatedByUserId UNIQUEIDENTIFIER NOT NULL FOREIGN KEY REFERENCES dbo.Users(UserId),
    CreatedAt       DATETIME2(3)     NOT NULL DEFAULT SYSUTCDATETIME()
);
CREATE INDEX IX_SnipLinks_WorkpaperCell ON dbo.SnipLinks (WorkpaperSetId, SheetId, CellKey);

-- Admin-only encrypted integration settings (AI Providers, OCR Endpoints, Entra ID, Feature Flags)
CREATE TABLE dbo.SystemSettings (
    SettingKey      NVARCHAR(100)    NOT NULL PRIMARY KEY,
    EncryptedValue  VARBINARY(MAX)   NOT NULL, -- Encrypted at rest (AES-256-GCM / Azure Key Vault)
    UpdatedByUserId UNIQUEIDENTIFIER NOT NULL FOREIGN KEY REFERENCES dbo.Users(UserId),
    UpdatedAt       DATETIME2(3)     NOT NULL DEFAULT SYSUTCDATETIME()
);

CREATE TABLE dbo.AuditLogs (
    AuditLogId      BIGINT IDENTITY(1,1) NOT NULL PRIMARY KEY,
    ActorUserId     UNIQUEIDENTIFIER NULL FOREIGN KEY REFERENCES dbo.Users(UserId),
    Action          NVARCHAR(100)    NOT NULL,
    TargetType      NVARCHAR(64)     NOT NULL,
    TargetId        NVARCHAR(128)    NULL,
    MetadataJson    NVARCHAR(MAX)    NULL,
    CreatedAt       DATETIME2(3)     NOT NULL DEFAULT SYSUTCDATETIME()
);
CREATE INDEX IX_AuditLogs_CreatedAt ON dbo.AuditLogs (CreatedAt DESC);
