CREATE TABLE IF NOT EXISTS users(user_id INT AUTO_INCREMENT PRIMARY KEY, name VARCHAR(50) NOT NULL, phone VARCHAR(15) NOT NULL,
 email VARCHAR(100) NOT NULL UNIQUE, password VARCHAR(255) NOT NULL, role ENUM('customer','partner','admin') DEFAULT 'customer', restaurant VARCHAR(60), approved BOOLEAN DEFAULT TRUE, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS menu_items(item_id INT AUTO_INCREMENT PRIMARY KEY, name VARCHAR(100) NOT NULL,
 category ENUM('North Indian','Chinese','Fast Food','Beverages') NOT NULL, price DECIMAL(8,2) NOT NULL CHECK(price>0),
 stock INT NOT NULL DEFAULT 0 CHECK(stock>=0), image VARCHAR(255), partner_id INT NULL, is_active BOOLEAN DEFAULT TRUE);
CREATE TABLE IF NOT EXISTS orders(order_id INT AUTO_INCREMENT PRIMARY KEY, user_id INT NULL, partner_id INT NULL, total_amount DECIMAL(8,2) NOT NULL,
 status ENUM('received','cooking','ready','delivered') DEFAULT 'received', order_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 customer_name VARCHAR(50) NOT NULL, customer_phone VARCHAR(15) NOT NULL, delivery_address TEXT,
 FOREIGN KEY(user_id) REFERENCES users(user_id) ON DELETE SET NULL);
CREATE TABLE IF NOT EXISTS order_items(order_id INT, item_id INT, quantity INT NOT NULL CHECK(quantity>0), price_at_order DECIMAL(8,2) NOT NULL,
 PRIMARY KEY(order_id,item_id), FOREIGN KEY(order_id) REFERENCES orders(order_id) ON DELETE CASCADE,
 FOREIGN KEY(item_id) REFERENCES menu_items(item_id))
