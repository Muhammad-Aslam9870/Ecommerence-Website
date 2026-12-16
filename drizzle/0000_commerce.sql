CREATE TABLE products (
 id INTEGER PRIMARY KEY AUTOINCREMENT, sku TEXT NOT NULL UNIQUE, name TEXT NOT NULL,
 category TEXT NOT NULL, type TEXT NOT NULL, description TEXT NOT NULL DEFAULT '', detail TEXT NOT NULL DEFAULT '',
 price INTEGER NOT NULL CHECK(price>0), old_price INTEGER CHECK(old_price IS NULL OR old_price>=price),
 is_new INTEGER NOT NULL DEFAULT 0 CHECK(is_new IN (0,1)), stock INTEGER NOT NULL DEFAULT 0 CHECK(stock>=0),
 active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1)), image_key TEXT NOT NULL DEFAULT 'headphones',
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE TABLE customers (
 id TEXT PRIMARY KEY, email TEXT NOT NULL, name TEXT NOT NULL, phone TEXT NOT NULL,
 city TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE TABLE orders (
 id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES customers(id), checkout_key TEXT NOT NULL,
 customer_name TEXT NOT NULL, customer_email TEXT NOT NULL, customer_phone TEXT NOT NULL,
 city TEXT NOT NULL, address TEXT NOT NULL, subtotal INTEGER NOT NULL CHECK(subtotal>=0),
 discount INTEGER NOT NULL CHECK(discount>=0), shipping INTEGER NOT NULL CHECK(shipping>=0),
 total INTEGER NOT NULL CHECK(total=subtotal-discount+shipping),
 status TEXT NOT NULL DEFAULT 'pending_payment' CHECK(status IN ('pending_payment','confirmed','processing','shipped','delivered','cancelled')),
 payment_status TEXT NOT NULL DEFAULT 'awaiting_link' CHECK(payment_status IN ('awaiting_link','awaiting_payment','paid')),
 payment_url TEXT, transaction_ref TEXT UNIQUE, tracking_number TEXT, tracking_carrier TEXT,
 is_test INTEGER NOT NULL DEFAULT 1 CHECK(is_test IN (0,1)), created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE(user_id,checkout_key)
);
--> statement-breakpoint
CREATE TABLE order_items (
 order_id TEXT NOT NULL REFERENCES orders(id), product_id INTEGER NOT NULL REFERENCES products(id),
 name TEXT NOT NULL, sku TEXT NOT NULL, unit_price INTEGER NOT NULL CHECK(unit_price>0),
 quantity INTEGER NOT NULL CHECK(quantity>0 AND quantity<=99), PRIMARY KEY(order_id,product_id)
);
--> statement-breakpoint
CREATE INDEX orders_by_user ON orders(user_id,created_at DESC);
--> statement-breakpoint
CREATE INDEX orders_by_status ON orders(status,created_at DESC);
--> statement-breakpoint
CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE inventory_events (
 id INTEGER PRIMARY KEY AUTOINCREMENT, product_id INTEGER NOT NULL REFERENCES products(id),
 delta INTEGER NOT NULL, reason TEXT NOT NULL, order_id TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE TRIGGER reserve_stock_guard BEFORE INSERT ON order_items BEGIN
 SELECT CASE WHEN NOT EXISTS(
   SELECT 1 FROM products WHERE id=NEW.product_id AND active=1 AND stock>=NEW.quantity AND price=NEW.unit_price
 ) THEN RAISE(ABORT,'stock_or_price_changed') END;
END;
--> statement-breakpoint
CREATE TRIGGER reserve_stock AFTER INSERT ON order_items BEGIN
 UPDATE products SET stock=stock-NEW.quantity,updated_at=CURRENT_TIMESTAMP WHERE id=NEW.product_id;
 INSERT INTO inventory_events(product_id,delta,reason,order_id) VALUES(NEW.product_id,-NEW.quantity,'reservation',NEW.order_id);
END;
--> statement-breakpoint
CREATE TRIGGER release_cancelled_stock AFTER UPDATE OF status ON orders
 WHEN OLD.status<>'cancelled' AND NEW.status='cancelled' BEGIN
 UPDATE products SET stock=stock+COALESCE((SELECT quantity FROM order_items WHERE order_id=NEW.id AND product_id=products.id),0),
 updated_at=CURRENT_TIMESTAMP WHERE id IN (SELECT product_id FROM order_items WHERE order_id=NEW.id);
 INSERT INTO inventory_events(product_id,delta,reason,order_id)
 SELECT product_id,quantity,'cancellation',NEW.id FROM order_items WHERE order_id=NEW.id;
END;
