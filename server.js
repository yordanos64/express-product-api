const express = require('express');
const bodyParser = require('body-parser');
const { v4: uuidv4 } = require('uuid');

// Initialize Express app
const app = express();
const PORT = process.env.PORT || 3000;



// 1. Request Logging Middleware
const requestLogger = (req, res, next) => {
  const timestamp = new Date().toISOString();
  console.log(`[${timestamp}] ${req.method} ${req.originalUrl} - IP: ${req.ip}`);
  next();
};

// 2. Authentication Middleware
const authenticate = (req, res, next) => {
  const authHeader = req.headers.authorization;
  
  if (!authHeader) {
    return res.status(401).json({
      success: false,
      error: 'Authentication required',
      message: 'Please provide an authorization token in the header'
    });
  }
  
  // Simple token validation
  const token = authHeader.startsWith('Bearer ') 
    ? authHeader.slice(7) 
    : authHeader;
  
  if (token !== 'secret-token-123') {
    return res.status(401).json({
      success: false,
      error: 'Invalid token',
      message: 'The provided token is invalid'
    });
  }
  
  req.user = { id: 1, name: 'Admin User' };
  next();
};

// 3. Validation Middleware
const validateProduct = (req, res, next) => {
  const { name, price, category } = req.body;
  const errors = [];
  
  if (!name || name.trim().length === 0) {
    errors.push('Product name is required');
  }
  
  if (!price || isNaN(price)) {
    errors.push('Valid price is required');
  } else if (price < 0) {
    errors.push('Price cannot be negative');
  }
  
  if (!category || category.trim().length === 0) {
    errors.push('Category is required');
  }
  
  if (errors.length > 0) {
    return res.status(400).json({
      success: false,
      error: 'Validation failed',
      messages: errors
    });
  }
  
  next();
};

// 4. Error Handling Middleware
const errorHandler = (err, req, res, next) => {
  console.error('Error:', err);
  
  res.status(500).json({
    success: false,
    error: 'Internal server error',
    message: process.env.NODE_ENV === 'development' ? err.message : 'Something went wrong'
  });
};

// 5. 404 Handler
const notFoundHandler = (req, res) => {
  res.status(404).json({
    success: false,
    error: 'Route not found',
    message: `The route ${req.originalUrl} does not exist`
  });
};



app.use(bodyParser.json());
app.use(requestLogger);



let products = [
  {
    id: '1',
    name: 'Laptop',
    description: 'High-performance laptop with 16GB RAM',
    price: 1200,
    category: 'electronics',
    inStock: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: '2',
    name: 'Smartphone',
    description: 'Latest model with 128GB storage',
    price: 800,
    category: 'electronics',
    inStock: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: '3',
    name: 'Coffee Maker',
    description: 'Programmable coffee maker with timer',
    price: 50,
    category: 'kitchen',
    inStock: false,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  }
];

// Root route
app.get('/', (req, res) => {
  res.json({
    message: 'Welcome to the Product API!',
    endpoints: {
      'GET /api/products': 'Get all products',
      'GET /api/products/:id': 'Get specific product',
      'POST /api/products': 'Create new product (requires auth)',
      'PUT /api/products/:id': 'Update product (requires auth)',
      'DELETE /api/products/:id': 'Delete product (requires auth)'
    },
    authentication: 'Use Authorization: Bearer secret-token-123'
  });
});

// Health check route
app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    message: 'API is running smoothly',
    timestamp: new Date().toISOString(),
    totalProducts: products.length
  });
});

// GET /api/products - Get all products with filtering, pagination, and search
app.get('/api/products', (req, res) => {
  try {
    let filteredProducts = [...products];
    
    // Filter by category
    if (req.query.category) {
      filteredProducts = filteredProducts.filter(
        product => product.category.toLowerCase() === req.query.category.toLowerCase()
      );
    }
    
    // Filter by inStock
    if (req.query.inStock) {
      const inStock = req.query.inStock.toLowerCase() === 'true';
      filteredProducts = filteredProducts.filter(
        product => product.inStock === inStock
      );
    }
    
    // Filter by price range
    if (req.query.minPrice) {
      filteredProducts = filteredProducts.filter(
        product => product.price >= parseFloat(req.query.minPrice)
      );
    }
    
    if (req.query.maxPrice) {
      filteredProducts = filteredProducts.filter(
        product => product.price <= parseFloat(req.query.maxPrice)
      );
    }
    
    // Search in name and description
    if (req.query.search) {
      const searchTerm = req.query.search.toLowerCase();
      filteredProducts = filteredProducts.filter(product =>
        product.name.toLowerCase().includes(searchTerm) ||
        product.description.toLowerCase().includes(searchTerm)
      );
    }
    
    // Pagination
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const startIndex = (page - 1) * limit;
    const endIndex = startIndex + limit;
    
    const paginatedProducts = filteredProducts.slice(startIndex, endIndex);
    
    res.json({
      success: true,
      data: paginatedProducts,
      pagination: {
        current: page,
        limit: limit,
        total: filteredProducts.length,
        pages: Math.ceil(filteredProducts.length / limit)
      },
      filters: {
        category: req.query.category || null,
        inStock: req.query.inStock || null,
        minPrice: req.query.minPrice || null,
        maxPrice: req.query.maxPrice || null,
        search: req.query.search || null
      }
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/products/:id - Get a specific product
app.get('/api/products/:id', (req, res) => {
  try {
    const product = products.find(p => p.id === req.params.id);
    
    if (!product) {
      return res.status(404).json({
        success: false,
        error: 'Product not found',
        message: `Product with ID ${req.params.id} not found`
      });
    }
    
    res.json({
      success: true,
      data: product
    });
  } catch (error) {
    next(error);
  }
});

// POST /api/products - Create a new product (with authentication and validation)
app.post('/api/products', authenticate, validateProduct, (req, res) => {
  try {
    const { name, description, price, category, inStock } = req.body;
    
    const newProduct = {
      id: uuidv4(),
      name: name.trim(),
      description: description ? description.trim() : '',
      price: parseFloat(price),
      category: category.trim(),
      inStock: Boolean(inStock),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    
    products.push(newProduct);
    
    res.status(201).json({
      success: true,
      message: 'Product created successfully',
      data: newProduct
    });
  } catch (error) {
    next(error);
  }
});

// PUT /api/products/:id - Update a product (with authentication and validation)
app.put('/api/products/:id', authenticate, validateProduct, (req, res) => {
  try {
    const productIndex = products.findIndex(p => p.id === req.params.id);
    
    if (productIndex === -1) {
      return res.status(404).json({
        success: false,
        error: 'Product not found',
        message: `Product with ID ${req.params.id} not found`
      });
    }
    
    const { name, description, price, category, inStock } = req.body;
    
    const updatedProduct = {
      ...products[productIndex],
      name: name.trim(),
      description: description ? description.trim() : '',
      price: parseFloat(price),
      category: category.trim(),
      inStock: Boolean(inStock),
      updatedAt: new Date().toISOString()
    };
    
    products[productIndex] = updatedProduct;
    
    res.json({
      success: true,
      message: 'Product updated successfully',
      data: updatedProduct
    });
  } catch (error) {
    next(error);
  }
});

// DELETE /api/products/:id - Delete a product (with authentication)
app.delete('/api/products/:id', authenticate, (req, res) => {
  try {
    const productIndex = products.findIndex(p => p.id === req.params.id);
    
    if (productIndex === -1) {
      return res.status(404).json({
        success: false,
        error: 'Product not found',
        message: `Product with ID ${req.params.id} not found`
      });
    }
    
    const deletedProduct = products.splice(productIndex, 1)[0];
    
    res.json({
      success: true,
      message: 'Product deleted successfully',
      data: deletedProduct
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/products/categories - Get all categories
app.get('/api/products/categories', (req, res) => {
  try {
    const categories = [...new Set(products.map(p => p.category))].sort();
    
    res.json({
      success: true,
      data: categories,
      count: categories.length
    });
  } catch (error) {
    next(error);
  }
});


app.use(notFoundHandler);
app.use(errorHandler);



app.listen(PORT, () => {
  console.log(`🚀 Server is running on http://localhost:${PORT}`);
  console.log(`📚 API Documentation available at http://localhost:${PORT}`);
  console.log(`🔐 Authentication token: secret-token-123`);
});

// Export the app for testing purposes
module.exports = app;