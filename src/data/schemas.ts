import { SampleQueryPreset, TableDef } from '../types/queryOpt';

export const BLOCK_SIZE_TUPLES = 20;

export const TABLE_CATALOG: TableDef[] = [
  {
    id: 'customers',
    name: 'Customers',
    shortCode: 'C',
    rows: 12000,
    avgRowBytes: 180,
    primaryKey: 'customer_id',
    columns: ['customer_id', 'region_id', 'segment', 'created_at'],
    description: 'Registered customer master records with regional segmentation.',
  },
  {
    id: 'orders',
    name: 'Orders',
    shortCode: 'O',
    rows: 120000,
    avgRowBytes: 96,
    primaryKey: 'order_id',
    columns: ['order_id', 'customer_id', 'status', 'order_date', 'total_amount'],
    description: 'Transactional order headers linked to customer accounts.',
  },
  {
    id: 'order_items',
    name: 'OrderItems',
    shortCode: 'OI',
    rows: 480000,
    avgRowBytes: 64,
    primaryKey: 'item_id',
    columns: ['item_id', 'order_id', 'product_id', 'quantity', 'unit_price'],
    description: 'Line-item breakdown per order referencing catalog products.',
  },
  {
    id: 'products',
    name: 'Products',
    shortCode: 'P',
    rows: 8500,
    avgRowBytes: 210,
    primaryKey: 'product_id',
    columns: ['product_id', 'supplier_id', 'category_id', 'sku', 'list_price'],
    description: 'Active retail product catalog with supplier and category keys.',
  },
  {
    id: 'suppliers',
    name: 'Suppliers',
    shortCode: 'S',
    rows: 600,
    avgRowBytes: 160,
    primaryKey: 'supplier_id',
    columns: ['supplier_id', 'region_id', 'company_name', 'rating'],
    description: 'Approved upstream product vendors and distribution partners.',
  },
  {
    id: 'categories',
    name: 'Categories',
    shortCode: 'CAT',
    rows: 120,
    avgRowBytes: 84,
    primaryKey: 'category_id',
    columns: ['category_id', 'parent_id', 'category_name'],
    description: 'Hierarchical merchandise classification lookup table.',
  },
  {
    id: 'regions',
    name: 'Regions',
    shortCode: 'R',
    rows: 40,
    avgRowBytes: 72,
    primaryKey: 'region_id',
    columns: ['region_id', 'country_code', 'region_name'],
    description: 'Geographic sales territories and fulfillment zones.',
  },
  {
    id: 'warehouses',
    name: 'Warehouses',
    shortCode: 'W',
    rows: 180,
    avgRowBytes: 140,
    primaryKey: 'warehouse_id',
    columns: ['warehouse_id', 'region_id', 'capacity_sqft'],
    description: 'Regional inventory storage and dispatch facilities.',
  },
];

export const SAMPLE_QUERIES: SampleQueryPreset[] = [
  {
    id: 'tc2_three_table_chain',
    title: 'Three-Table Fulfillment Join',
    category: 'Standard Chain',
    testCaseLabel: 'Test Case 2 · 3 Tables',
    description:
      'Demonstrates candidate generation and minimum-cost selection across Customers, Orders, and OrderItems.',
    sql: `SELECT c.customer_id, o.order_id, oi.product_id, oi.quantity
FROM Orders o
JOIN OrderItems oi ON o.order_id = oi.order_id
JOIN Customers c ON o.customer_id = c.customer_id;`,
    tableIds: ['orders', 'order_items', 'customers'],
    edges: [
      {
        id: 'e_o_oi',
        leftTableId: 'orders',
        rightTableId: 'order_items',
        leftColumn: 'order_id',
        rightColumn: 'order_id',
        selectivity: 0.00001,
      },
      {
        id: 'e_o_c',
        leftTableId: 'orders',
        rightTableId: 'customers',
        leftColumn: 'customer_id',
        rightColumn: 'customer_id',
        selectivity: 0.00008,
      },
    ],
    defaultAlgorithm: 'nested_loop',
  },
  {
    id: 'tc1_two_table_join',
    title: 'Two-Table Customer Orders',
    category: 'Baseline Pair',
    testCaseLabel: 'Test Case 1 · 2 Tables',
    description:
      'Verifies base DP initialization and outer vs. inner relation cost asymmetry for two joined tables.',
    sql: `SELECT o.order_id, c.segment, o.total_amount
FROM Orders o
JOIN Customers c ON o.customer_id = c.customer_id;`,
    tableIds: ['orders', 'customers'],
    edges: [
      {
        id: 'e_o_c_2',
        leftTableId: 'orders',
        rightTableId: 'customers',
        leftColumn: 'customer_id',
        rightColumn: 'customer_id',
        selectivity: 0.000083,
      },
    ],
    defaultAlgorithm: 'nested_loop',
  },
  {
    id: 'tc3_four_table_ecommerce',
    title: 'Four-Table Retail Pipeline',
    category: 'Multi-Join DP',
    testCaseLabel: 'Test Case 3 · 4 Tables',
    description:
      'Shows subproblem reuse across 15 DP subsets joining Customers, Orders, OrderItems, and Products.',
    sql: `SELECT o.order_id, c.segment, oi.quantity, p.sku
FROM Orders o
JOIN OrderItems oi ON o.order_id = oi.order_id
JOIN Products p ON oi.product_id = p.product_id
JOIN Customers c ON o.customer_id = c.customer_id;`,
    tableIds: ['orders', 'order_items', 'products', 'customers'],
    edges: [
      {
        id: 'e4_o_oi',
        leftTableId: 'orders',
        rightTableId: 'order_items',
        leftColumn: 'order_id',
        rightColumn: 'order_id',
        selectivity: 0.0000085,
      },
      {
        id: 'e4_oi_p',
        leftTableId: 'order_items',
        rightTableId: 'products',
        leftColumn: 'product_id',
        rightColumn: 'product_id',
        selectivity: 0.00012,
      },
      {
        id: 'e4_o_c',
        leftTableId: 'orders',
        rightTableId: 'customers',
        leftColumn: 'customer_id',
        rightColumn: 'customer_id',
        selectivity: 0.000083,
      },
    ],
    defaultAlgorithm: 'nested_loop',
  },
  {
    id: 'tc3_five_table_supply',
    title: 'Five-Table Supply Analytics',
    category: 'Complex Graph',
    testCaseLabel: 'Test Case 3 & 5 · 5 Tables',
    description:
      'Benchmarks Dynamic Programming (31 subsets) against 120 permutation orders across a 5-table schema.',
    sql: `SELECT r.region_name, s.company_name, p.sku, oi.quantity, o.order_date
FROM OrderItems oi
JOIN Orders o ON oi.order_id = o.order_id
JOIN Products p ON oi.product_id = p.product_id
JOIN Suppliers s ON p.supplier_id = s.supplier_id
JOIN Regions r ON s.region_id = r.region_id;`,
    tableIds: ['order_items', 'orders', 'products', 'suppliers', 'regions'],
    edges: [
      {
        id: 'e5_oi_o',
        leftTableId: 'order_items',
        rightTableId: 'orders',
        leftColumn: 'order_id',
        rightColumn: 'order_id',
        selectivity: 0.0000083,
      },
      {
        id: 'e5_oi_p',
        leftTableId: 'order_items',
        rightTableId: 'products',
        leftColumn: 'product_id',
        rightColumn: 'product_id',
        selectivity: 0.000118,
      },
      {
        id: 'e5_p_s',
        leftTableId: 'products',
        rightTableId: 'suppliers',
        leftColumn: 'supplier_id',
        rightColumn: 'supplier_id',
        selectivity: 0.00167,
      },
      {
        id: 'e5_s_r',
        leftTableId: 'suppliers',
        rightTableId: 'regions',
        leftColumn: 'region_id',
        rightColumn: 'region_id',
        selectivity: 0.025,
      },
    ],
    defaultAlgorithm: 'nested_loop',
  },
  {
    id: 'tc4_skewed_selectivity',
    title: 'Skewed Selectivity Star Join',
    category: 'Selectivity Study',
    testCaseLabel: 'Test Case 4 · Skewed f',
    description:
      'Demonstrates how a highly selective predicate (f = 0.00002) pulls a branch earlier in the optimal plan.',
    sql: `SELECT p.sku, cat.category_name, s.company_name, oi.quantity
FROM Products p
JOIN Categories cat ON p.category_id = cat.category_id
JOIN Suppliers s ON p.supplier_id = s.supplier_id
JOIN OrderItems oi ON p.product_id = oi.product_id;`,
    tableIds: ['products', 'categories', 'suppliers', 'order_items'],
    edges: [
      {
        id: 'e4s_p_cat',
        leftTableId: 'products',
        rightTableId: 'categories',
        leftColumn: 'category_id',
        rightColumn: 'category_id',
        selectivity: 0.0083,
      },
      {
        id: 'e4s_p_s',
        leftTableId: 'products',
        rightTableId: 'suppliers',
        leftColumn: 'supplier_id',
        rightColumn: 'supplier_id',
        selectivity: 0.00167,
      },
      {
        id: 'e4s_p_oi',
        leftTableId: 'products',
        rightTableId: 'order_items',
        leftColumn: 'product_id',
        rightColumn: 'product_id',
        selectivity: 0.00002,
      },
    ],
    defaultAlgorithm: 'nested_loop',
  },
  {
    id: 'tc6_disconnected_invalid',
    title: 'Disconnected Join Graph (Invalid)',
    category: 'Validation Case',
    testCaseLabel: 'Test Case 6 · Invalid',
    description:
      'Missing join edge between Order-Customer and Product-Category components to test validator rejection.',
    sql: `SELECT c.segment, o.order_id, p.sku, cat.category_name
FROM Customers c
JOIN Orders o ON c.customer_id = o.customer_id
CROSS JOIN Products p
JOIN Categories cat ON p.category_id = cat.category_id;`,
    tableIds: ['customers', 'orders', 'products', 'categories'],
    edges: [
      {
        id: 'e6_c_o',
        leftTableId: 'customers',
        rightTableId: 'orders',
        leftColumn: 'customer_id',
        rightColumn: 'customer_id',
        selectivity: 0.000083,
      },
      {
        id: 'e6_p_cat',
        leftTableId: 'products',
        rightTableId: 'categories',
        leftColumn: 'category_id',
        rightColumn: 'category_id',
        selectivity: 0.0083,
      },
    ],
    defaultAlgorithm: 'nested_loop',
  },
];
