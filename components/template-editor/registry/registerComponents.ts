import { ComponentRegistry } from '../registry/ComponentRegistry';
import { TextComponent } from '../canvas-components/TextComponent/TextComponent';
import { ImageComponent } from '../canvas-components/ImageComponent/ImageComponent';
import { TableComponent } from '../canvas-components/TableComponent/TableComponent';
import { DividerComponent } from '../canvas-components/DividerComponent/DividerComponent';
import { SpacerComponent } from '../canvas-components/SpacerComponent/SpacerComponent';
import { SectionComponent } from '../canvas-components/SectionComponent/SectionComponent';
import { RowComponent } from '../canvas-components/RowComponent/RowComponent';
import { ColumnComponent } from '../canvas-components/ColumnComponent/ColumnComponent';
import { GridComponent } from '../canvas-components/GridComponent/GridComponent';
import { FieldComponent } from '../canvas-components/FieldComponent/FieldComponent';
import { SummaryComponent } from '../canvas-components/SummaryComponent/SummaryComponent';

export function registerAllComponents() {
  ComponentRegistry.register({
    type: 'text',
    label: 'Text',
    description: 'Display static or dynamic text',
    category: 'basic',
    icon: 'text',
    component: TextComponent,
    defaultProps: { content: 'Text block', align: 'left' },
    defaultStyles: [],
    canHaveChildren: false,
    isContainer: false,
  });

  ComponentRegistry.register({
    type: 'image',
    label: 'Image',
    description: 'Display an image or logo',
    category: 'basic',
    icon: 'image',
    component: ImageComponent,
    defaultProps: { width: '100px', height: '60px', objectFit: 'contain' },
    defaultStyles: [],
    canHaveChildren: false,
    isContainer: false,
  });

  ComponentRegistry.register({
    type: 'table',
    label: 'Table',
    description: 'Tabular data display',
    category: 'basic',
    icon: 'table',
    component: TableComponent,
    defaultProps: {
      columns: [
        { key: 'col1', label: 'Column 1' },
        { key: 'col2', label: 'Column 2' },
      ],
      showHeader: true,
      striped: false,
      bordered: true,
      compact: false,
    },
    defaultStyles: [],
    canHaveChildren: false,
    isContainer: false,
  });

  ComponentRegistry.register({
    type: 'divider',
    label: 'Divider',
    description: 'Horizontal rule / separator',
    category: 'basic',
    icon: 'divider',
    component: DividerComponent,
    defaultProps: { thickness: 1, style: 'solid' },
    defaultStyles: [],
    canHaveChildren: false,
    isContainer: false,
  });

  ComponentRegistry.register({
    type: 'spacer',
    label: 'Spacer',
    description: 'Vertical whitespace',
    category: 'basic',
    icon: 'spacer',
    component: SpacerComponent,
    defaultProps: { height: '16px' },
    defaultStyles: [],
    canHaveChildren: false,
    isContainer: false,
  });

  ComponentRegistry.register({
    type: 'section',
    label: 'Section',
    description: 'Labeled container section',
    category: 'layout',
    icon: 'section',
    component: SectionComponent,
    defaultProps: { bordered: true, padding: '8px' },
    defaultStyles: [],
    canHaveChildren: true,
    isContainer: true,
  });

  ComponentRegistry.register({
    type: 'row',
    label: 'Row',
    description: 'Horizontal flex row',
    category: 'layout',
    icon: 'row',
    component: RowComponent,
    defaultProps: { gap: '8px', align: 'stretch' },
    defaultStyles: [],
    canHaveChildren: true,
    isContainer: true,
  });

  ComponentRegistry.register({
    type: 'column',
    label: 'Column',
    description: 'Flex column inside a row',
    category: 'layout',
    icon: 'column',
    component: ColumnComponent,
    defaultProps: { gap: '4px' },
    defaultStyles: [],
    canHaveChildren: true,
    isContainer: true,
  });

  ComponentRegistry.register({
    type: 'grid',
    label: 'Grid',
    description: 'CSS grid container',
    category: 'layout',
    icon: 'grid',
    component: GridComponent,
    defaultProps: { columns: 2, gap: '8px' },
    defaultStyles: [],
    canHaveChildren: true,
    isContainer: true,
  });

  ComponentRegistry.register({
    type: 'field',
    label: 'Field',
    description: 'Label + data field binding',
    category: 'data',
    icon: 'field',
    component: FieldComponent,
    defaultProps: { inline: false },
    defaultStyles: [],
    canHaveChildren: false,
    isContainer: false,
  });

  ComponentRegistry.register({
    type: 'summary',
    label: 'Summary',
    description: 'Summary block with label/value pairs',
    category: 'data',
    icon: 'summary',
    component: SummaryComponent,
    defaultProps: { items: [], bordered: false },
    defaultStyles: [],
    canHaveChildren: false,
    isContainer: false,
  });
}
