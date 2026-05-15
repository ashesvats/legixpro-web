# Data Source Configuration Architecture

This document describes the overall architecture and logic for template data source configuration. It focuses on how the feature is structured conceptually, how data source definitions are saved, and how CSV configuration works today.

For broader template authoring behavior, see `docs/TEMPLATE.md`. For managed storage and file catalog behavior, see `docs/FILES_STORAGE.md`.

## Purpose

Data source configuration defines where template input data comes from and how multiple datasets relate to each other before statement generation runs.

The template editor stores this configuration inside the template `dataSource` JSON under the reserved `__dataSourceConfiguration` key. This keeps data source configuration colocated with the template draft while preserving the existing sample JSON used by preview, validation, and rendering.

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
- selected file path or source location
- source-specific parsing options
- path template and dynamic path parameters
- resolved sample path used for validation
- detected or configured headers/fields
- master primary key and transaction foreign key mapping

UI-only state, temporary validation state, and open dialog state should not be persisted.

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

- CSV file selected from managed storage
- delimiter, such as comma, pipe, semicolon, tab, or custom value
- text qualifier
- escape character
- detected headers from the first row of the selected managed file
- date format used for resolving dynamic file paths
- static or dynamic path template
- master/transaction key relationship

When a CSV file is selected, the system previews the stored file server-side and extracts the first row as headers. Those headers are then used in the key mapping step.

## Dynamic File Mapping

Dynamic file mapping starts from a real selected file path. The selected path is split into editable path segments so users can decide which segments are fixed and which are dynamic.

Example selected path:

```text
Statements/Apple/2026/05/master.csv
```

Possible dynamic template:

```text
Statements/Apple/{{year}}/{{month}}/master.csv
```

Each segment stores:

- current selected value
- whether the segment is dynamic
- parameter name when dynamic

The UI keeps the current value visible for every segment so users can understand what each dynamic parameter replaces. A resolved sample path is produced from the template and selected date format, then validated through the file service before saving.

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
- CSV headers can be detected or configured
- master primary key is selected
- transaction foreign key is selected
- the mapped keys are compatible for the configured datasets

Validation should happen at the action/service boundary when runtime behavior depends on server-side state, especially file existence and file access.

## Future Extension Points

Future source types should plug into the same architecture by providing source-specific implementations for:

- source selection fields
- source validation
- field/header discovery
- dynamic path or request parameter mapping
- runtime data loading
- normalized master and transaction dataset output

The editor should remain source-type aware, but the downstream template execution model should receive normalized datasets rather than UI-specific configuration.