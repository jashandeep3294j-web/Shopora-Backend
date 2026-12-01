import Product from "../modules/product.model.js";


export const addProduct = async(req , res)=>{
    try {
        const {name,description,price,category,image,stock} = req.body
        if(!name || price === undefined || !category){
            return res.status(400).json({
                success:false,
                message:"Name Price Category are required"
            })
        }

        const product = await Product.create({
            name,
            description,
            price,
            category,
            image,
            stock
        })

        return res.status(201).json({
            success:true,
            message:"Product created successfully",
            product
        })

    } catch (error) {
        console.error("Create product error:", error.message);

        return res.status(500).json({
            suucess:false,
            message:"Failed to create product"
        })
    }
}



export const getAllProduct = async (req, res) => {
  try {
    const {
      search,
      category,
      minPrice,
      maxPrice,
      sortBy = "newest",
      page,
      limit,
    } = req.query;

    // Build MongoDB filter
    const filter = {};

    // Search by name, category or description
    if (search && search.trim()) {
      const safeSearch = search.trim().replace(
        /[.*+?^${}()|[\]\\]/g,
        "\\$&"
      );

      filter.$or = [
        { name: { $regex: safeSearch, $options: "i" } },
        { category: { $regex: safeSearch, $options: "i" } },
        { description: { $regex: safeSearch, $options: "i" } },
      ];
    }

    // Category filter
    if (category && category !== "All") {
      filter.category = category;
    }

    // Price filter
    if (minPrice !== undefined || maxPrice !== undefined) {
      filter.price = {};

      if (minPrice !== undefined) {
        const min = Number(minPrice);

        if (!Number.isFinite(min) || min < 0) {
          return res.status(400).json({
            success: false,
            message: "Invalid minimum price",
          });
        }

        filter.price.$gte = min;
      }

      if (maxPrice !== undefined) {
        const max = Number(maxPrice);

        if (!Number.isFinite(max) || max < 0) {
          return res.status(400).json({
            success: false,
            message: "Invalid maximum price",
          });
        }

        filter.price.$lte = max;
      }

      if (
        filter.price.$gte !== undefined &&
        filter.price.$lte !== undefined &&
        filter.price.$gte > filter.price.$lte
      ) {
        return res.status(400).json({
          success: false,
          message: "Minimum price cannot be greater than maximum price",
        });
      }
    }

    // Sorting
    const sortOptions = {
      newest: { createdAt: -1 },
      "price-low": { price: 1 },
      "price-high": { price: -1 },
      "name-az": { name: 1 },
    };

    const sort = sortOptions[sortBy] || sortOptions.newest;

    // Count matching products
    const totalProducts = await Product.countDocuments(filter);

    let query = Product.find(filter).sort(sort);

    // Optional pagination
    let pagination = {};

    if (page !== undefined || limit !== undefined) {
      const currentPage = Number(page || 1);
      const perPage = Number(limit || 12);

      if (
        !Number.isInteger(currentPage) ||
        !Number.isInteger(perPage) ||
        currentPage < 1 ||
        perPage < 1 ||
        perPage > 100
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid pagination values",
        });
      }

      query = query
        .skip((currentPage - 1) * perPage)
        .limit(perPage);

      pagination = {
        currentPage,
        perPage,
        totalPages: Math.ceil(totalProducts / perPage),
      };
    }

    const products = await query;

    return res.status(200).json({
      success: true,
      count: products.length,
      totalProducts,
      ...pagination,
      products,
    });

  } catch (error) {
    console.error("Get product error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch products",
    });
  }
};



export const getProductById = async (req, res) => {
  try {
    const { productId } = req.params;

    if (!productId.match(/^[0-9a-fA-F]{24}$/)) {
      return res.status(400).json({
        success: false,
        message: "Invalid product ID",
      });
    }

    const product = await Product.findById(productId);

    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    return res.status(200).json({
      success: true,
      product,
    });
  } catch (error) {
    console.error("Get product error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch product",
    });
  }
};


export const updateProduct = async (req, res) => {
  try {
    const { productId } = req.params;
    const { name, description, price, category, image, stock } = req.body;

    if (!productId.match(/^[0-9a-fA-F]{24}$/)) {
      return res.status(400).json({
        success: false,
        message: "Invalid product ID",
      });
    }

    const allowedFields = [
      "name",
      "description",
      "price",
      "category",
      "image",
      "stock",
    ];

    const updates = {};

    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        success: false,
        message: "Provide at least one field to update",
      });
    }

    const product = await Product.findByIdAndUpdate(
      productId,
      { $set: updates },
      { new: true, runValidators: true }
    );

    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Product updated successfully",
      product,
    });
  } catch (error) {
    console.error("Update product error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to update product",
    });
  }
};


export const deleteProduct = async(req, res)=>{
  try {
    const {productId} = req.params

    if (!productId.match(/^[0-9a-fA-F]{24}$/)) {
      return res.status(400).json({
        success: false,
        message: "Invalid product ID",
      });
    }

   const product = await Product.findByIdAndDelete(productId)
   if(!product){
    return res.status(404).json({
      success:false,
      message:"Product not found"
    })
   }

   return res.status(200).json({
    success:true,
    message:"Product deleted successfully"
   })
  } catch (error) {
    console.log("Delete product error:", error.message);
    
    return res.status(500).json({
      success:false,
      message:"Failed to delete product"
    })
  }
}



