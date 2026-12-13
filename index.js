const express = require('express');
const mysql = require('mysql2/promise');

const app = express();
app.use(express.json());


const dbConfig = {
  host: 'localhost',
  user: 'root',
  password: '',
  waitForConnections: true,
  connectionLimit: 10
};

let pool;

async function initDB() {
  const connection = await mysql.createConnection({
    host: dbConfig.host,
    user: dbConfig.user,
    password: dbConfig.password
  });

  await connection.query('CREATE DATABASE IF NOT EXISTS retail_store');
  await connection.end();

  pool = mysql.createPool({ ...dbConfig, database: 'retail_store' });

  await pool.query(`
    CREATE TABLE IF NOT EXISTS Suppliers (
      SupplierID INT AUTO_INCREMENT PRIMARY KEY,
      SupplierName TEXT,
      ContactNumber TEXT
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS Products (
      ProductID INT AUTO_INCREMENT PRIMARY KEY,
      ProductName TEXT,
      Price DECIMAL(10, 2),
      StockQuantity INT,
      SupplierID INT,
      FOREIGN KEY (SupplierID) REFERENCES Suppliers(SupplierID) ON DELETE SET NULL
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS Sales (
      SaleID INT AUTO_INCREMENT PRIMARY KEY,
      ProductID INT,
      QuantitySold INT,
      SaleDate DATE,
      FOREIGN KEY (ProductID) REFERENCES Products(ProductID) ON DELETE CASCADE
    )
  `);
  console.log('Database and tables ready!');
}


app.post('/products', async (req, res) => {
  const { ProductName, Price, StockQuantity, SupplierID } = req.body;
  const [result] = await pool.query(
    'INSERT INTO Products (ProductName, Price, StockQuantity, SupplierID) VALUES (?, ?, ?, ?)',
    [ProductName, Price, StockQuantity, SupplierID]
  );
  res.status(201).json({ message: 'Product created', id: result.insertId });
});

app.get('/products', async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM Products');
  res.json(rows);
});

app.get('/products/:id', async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM Products WHERE ProductID = ?', [req.params.id]);
  res.json(rows[0] || { message: 'Product not found' });
});

app.put('/products/:id', async (req, res) => {
  const { ProductName, Price, StockQuantity, SupplierID } = req.body;
  await pool.query(
    'UPDATE Products SET ProductName = ?, Price = ?, StockQuantity = ?, SupplierID = ? WHERE ProductID = ?',
    [ProductName, Price, StockQuantity, SupplierID, req.params.id]
  );
  res.json({ message: 'Product updated' });
});

app.delete('/products/:id', async (req, res) => {
  await pool.query('DELETE FROM Products WHERE ProductID = ?', [req.params.id]);
  res.json({ message: 'Product deleted' });
});


app.post('/suppliers', async (req, res) => {
  const { SupplierName, ContactNumber } = req.body;
  const [result] = await pool.query(
    'INSERT INTO Suppliers (SupplierName, ContactNumber) VALUES (?, ?)',
    [SupplierName, ContactNumber]
  );
  res.status(201).json({ message: 'Supplier created', id: result.insertId });
});

app.get('/suppliers', async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM Suppliers');
  res.json(rows);
});

app.put('/suppliers/:id', async (req, res) => {
  const { SupplierName, ContactNumber } = req.body;
  await pool.query(
    'UPDATE Suppliers SET SupplierName = ?, ContactNumber = ? WHERE SupplierID = ?',
    [SupplierName, ContactNumber, req.params.id]
  );
  res.json({ message: 'Supplier updated' });
});

app.delete('/suppliers/:id', async (req, res) => {
  await pool.query('DELETE FROM Suppliers WHERE SupplierID = ?', [req.params.id]);
  res.json({ message: 'Supplier deleted' });
});


app.post('/sales', async (req, res) => {
  const { ProductID, QuantitySold, SaleDate } = req.body;
  const [result] = await pool.query(
    'INSERT INTO Sales (ProductID, QuantitySold, SaleDate) VALUES (?, ?, ?)',
    [ProductID, QuantitySold, SaleDate]
  );
  res.status(201).json({ message: 'Sale recorded', id: result.insertId });
});

app.get('/sales', async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM Sales');
  res.json(rows);
});

app.get('/sales/product/:productId', async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM Sales WHERE ProductID = ?', [req.params.productId]);
  res.json(rows);
});

app.post('/schema/add-category', async (req, res) => {
  await pool.query('ALTER TABLE Products ADD COLUMN Category VARCHAR(100)');
  res.json({ message: 'Category column added' });
});

app.delete('/schema/remove-category', async (req, res) => {
  await pool.query('ALTER TABLE Products DROP COLUMN Category');
  res.json({ message: 'Category column removed' });
});

app.put('/schema/modify-contact', async (req, res) => {
  await pool.query('ALTER TABLE Suppliers MODIFY ContactNumber VARCHAR(15)');
  res.json({ message: 'ContactNumber changed to VARCHAR(15)' });
});

app.put('/schema/product-name-not-null', async (req, res) => {
  await pool.query('ALTER TABLE Products MODIFY ProductName VARCHAR(255) NOT NULL');
  res.json({ message: 'NOT NULL constraint added to ProductName' });
});

app.post('/seed', async (req, res) => {
  const [sup] = await pool.query(
    "INSERT INTO Suppliers (SupplierName, ContactNumber) VALUES ('FreshFoods', '01001234567')"
  );
  const supplierId = sup.insertId;

  const [milk] = await pool.query(
    "INSERT INTO Products (ProductName, Price, StockQuantity, SupplierID) VALUES ('Milk', 15.00, 50, ?)",
    [supplierId]
  );
  await pool.query(
    "INSERT INTO Products (ProductName, Price, StockQuantity, SupplierID) VALUES ('Bread', 10.00, 30, ?), ('Eggs', 20.00, 40, ?)",
    [supplierId, supplierId]
  );

  await pool.query(
    "INSERT INTO Sales (ProductID, QuantitySold, SaleDate) VALUES (?, 2, '2025-05-20')",
    [milk.insertId]
  );
  res.json({ message: 'Initial data inserted successfully' });
});

app.put('/tasks/update-bread-price', async (req, res) => {
  await pool.query("UPDATE Products SET Price = 25.00 WHERE ProductName = 'Bread'");
  res.json({ message: 'Bread price updated to 25.00' });
});

app.delete('/tasks/delete-eggs', async (req, res) => {
  await pool.query("DELETE FROM Products WHERE ProductName = 'Eggs'");
  res.json({ message: 'Eggs product deleted' });
});

app.get('/reports/total-sold', async (req, res) => {
  const [rows] = await pool.query(`
    SELECT p.ProductID, p.ProductName, COALESCE(SUM(s.QuantitySold), 0) AS TotalQuantitySold
    FROM Products p
    LEFT JOIN Sales s ON p.ProductID = s.ProductID
    GROUP BY p.ProductID, p.ProductName
  `);
  res.json(rows);
});

app.get('/reports/highest-stock', async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM Products ORDER BY StockQuantity DESC LIMIT 1');
  res.json(rows[0]);
});

app.get('/reports/suppliers-f', async (req, res) => {
  const [rows] = await pool.query("SELECT * FROM Suppliers WHERE SupplierName LIKE 'F%'");
  res.json(rows);
});

app.get('/reports/never-sold', async (req, res) => {
  const [rows] = await pool.query(`
    SELECT p.* FROM Products p
    LEFT JOIN Sales s ON p.ProductID = s.ProductID
    WHERE s.SaleID IS NULL
  `);
  res.json(rows);
});

app.get('/reports/sales-details', async (req, res) => {
  const [rows] = await pool.query(`
    SELECT p.ProductName, s.QuantitySold, s.SaleDate
    FROM Sales s
    JOIN Products p ON s.ProductID = p.ProductID
  `);
  res.json(rows);
});

app.post('/admin/setup-manager', async (req, res) => {
  await pool.query("CREATE USER IF NOT EXISTS 'store_manager'@'localhost' IDENTIFIED BY 'Manager123!'");
  await pool.query("GRANT SELECT, INSERT, UPDATE ON retail_store.* TO 'store_manager'@'localhost'");
  await pool.query("FLUSH PRIVILEGES");
  res.json({ message: 'store_manager created and granted SELECT, INSERT, UPDATE' });
});

app.post('/admin/revoke-update', async (req, res) => {
  await pool.query("REVOKE UPDATE ON retail_store.* FROM 'store_manager'@'localhost'");
  await pool.query("FLUSH PRIVILEGES");
  res.json({ message: 'UPDATE revoked from store_manager' });
});

app.post('/admin/grant-delete-sales', async (req, res) => {
  await pool.query("GRANT DELETE ON retail_store.Sales TO 'store_manager'@'localhost'");
  await pool.query("FLUSH PRIVILEGES");
  res.json({ message: 'DELETE granted on Sales table to store_manager' });
});

initDB()
  .then(() => {
    app.listen(3000, () => console.log('Server running on http://localhost:3000'));
  })
  .catch((err) => console.error('DB Init Error:', err));