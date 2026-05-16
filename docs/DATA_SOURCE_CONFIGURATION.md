# Data Source Configuration Architecture

This document describes the overall architecture and logic for template data source configuration. It focuses on how the feature is structured conceptually, how data source definitions are saved, and how CSV configuration works today.

For broader template authoring behavior, see `docs/TEMPLATE.md`. For managed storage and file catalog behavior, see `docs/FILES_STORAGE.md`.

## Purpose

Data source configuration defines where template input data comes from and how multiple datasets relate to each other before statement generation runs.

The create statement-template flow stores this configuration in a dedicated `DataSourceConfiguration` database record and links the created `Template` row through `dataSourceConfigurationId`. The same configuration is also embedded inside the template `dataSource` JSON under the reserved `__dataSourceConfiguration` key. A validated preview snapshot is materialized at the datasource boundary and stored under `__dataSourcePreview` so the template editor can render preview data and variable catalogs from a normalized server-generated payload instead of guessing from raw sample JSON.

## Supported And Planned Source Types

Current active source type:

- `CSV`: The first implemented source type. It uses managed storage files, CSV parsing options, dynamic path mapping, and dataset relationship mapping.

Planned source types:

- `Text`: Planned for plain text or structured text extraction workflows. The source selection step already reserves space for it, but execution and parsing rules are not implemented yet.
- `API`: Planned for pulling statement data from HTTP/API integrations. The source selection step already reserves space for it, but authentication, request configuration, schema mapping, and execution are not implemented yet.

The source type step is intentionally placed first so future source types can reuse the same downstream concepts where possible: master data, transaction data, key mapping, validation, and review.

## High-Level Architecture

The configuration flow is a guided wizard in the template editor.

Core steps:

1. Select source type.
2. Configure master data.
3. Configure transaction data.
4. Map master and transaction keys.
5. Review and save the configuration.

The master and transaction dataset steps are shared across source types by design. CSV is active first, but future Text and API implementations should still produce equivalent dataset definitions that can participate in key mapping and template execution.

## Configuration Storage

The saved configuration should contain only durable, runtime-meaningful values:

- source type
- dataset identifiers and labels
- selected managed file node ids
- selected file path or source location
- source-specific parsing options
- path template and dynamic path parameters
- resolved sample path used for validation
- detected or configured headers/fields
- master primary key and transaction foreign key mapping

For statement templates created through `/statement-template/create`, the database write is atomic: the action validates the data source configuration, creates the `DataSourceConfiguration` record, and creates the linked statement template in a single Prisma transaction. If either write fails, neither record is kept.

UI-only state, temporary validation state, and open dialog state should not be persisted.

The materialized preview snapshot is derived state, not authoring state. It is persisted as a cache of the last validated preview so the template editor can load quickly and keep using normalized `master` and `transactions` data plus validated field catalogs.

## Managed File Selection

CSV file selection uses the managed file catalog rather than the browser file picker. The selector reads from the app storage system through the file service boundary.

Key logic:

- files are listed from `FileNode` records in managed storage
- file visibility respects platform permissions and file ACL rules
- users can search by file name or logical path
- recent mode shows recently updated/uploaded files with their paths
- selectors can apply extension, MIME type, base path, and folder-selection options
- selected files provide a logical catalog path, not a local OS path

This is important because saved data source paths must be resolvable by backend execution, not tied to a user's local machine.

## CSV Data Source Logic

CSV is the active source type today.

CSV configuration includes:

- CSV file selected from managed storage, including the current `FileNode` id used to fetch and preview it
- delimiter, such as comma, pipe, semicolon, tab, or custom value
- text qualifier
- escape character
- detected headers from the first row of the selected managed file
- automatically detected date-pattern segments from the selected file path
- static or dynamic path template
- master/transaction key relationship

When a CSV file is selected, the system previews the stored file server-side and extracts the first row as headers. Those headers are then used in the key mapping step.

## Dynamic File Mapping

Dynamic file mapping starts from a real selected file path. The selected path is split into path segments, and date-like segments are detected automatically.

Example selected path:

```text
data/sales/2012-03-25/sales_data.csv
```

Detected dynamic template:

```text
data/sales/{YYYY-MM-DD}/sales_data.csv
```

Another supported example:

```text
data/sales/03-25/sales_data.csv
```

Detected dynamic template:

```text
data/sales/{MM-DD}/sales_data.csv
```

Each dynamic segment stores:

- current selected value
- detected or selected date pattern
- placeholder syntax such as `{YYYY-MM-DD}` or `{MM-DD}`

The UI shows only dynamic date segments in the File Path Builder table. Users can change the detected pattern from a dropdown, but the current text is read-only because it comes from the selected managed storage path. The resolved sample path is rebuilt from the current selected segment values and validated through the file service before saving.

## Master And Transaction Relationship

Templates usually need both master-level data and transaction-level data.

The configuration captures:

- master dataset source
- transaction dataset source
- master primary key
- transaction foreign key

The key mapping lets execution join or associate transaction rows with the correct master record. The same relationship model should remain available for future Text and API source types, even if their parsing logic differs.

## Validation Rules

Before saving, the configuration should validate that:

- a supported source type is selected
- required source-specific settings exist
- selected or resolved paths exist in managed storage where applicable
- selected managed file ids can still be read where applicable
- CSV headers can be detected or configured
- persisted detected headers still match the selected files
- master primary key is selected
- transaction foreign key is selected
- the mapped keys are compatible for the configured datasets

Validation happens in the wizard before submission and again at the action/service boundary before statement-template creation. Server validation is required for file existence, file access, extracted headers, and key mapping because runtime behavior depends on server-side managed storage state.

## Future Extension Points

Future source types should plug into the same architecture by providing source-specific implementations for:

- source selection fields
- source validation
- field/header discovery
- dynamic path or request parameter mapping
- runtime data loading
- normalized master and transaction dataset output

The editor should remain source-type aware, but the downstream template execution model should receive normalized datasets rather than UI-specific configuration.