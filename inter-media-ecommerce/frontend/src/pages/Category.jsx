import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import api from "../config/api";
import ProductCard from "../components/ProductCard";

const Category = () => {
  const { name } = useParams();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchProductsByCategory = async () => {
      try {
        setLoading(true);
        const { data } = await api.get(`/products?category=${name}`);
        setProducts(data.data || []);
      } catch (err) {
        setError("Gagal memuat produk kategori");
      } finally {
        setLoading(false);
      }
    };

    fetchProductsByCategory();
  }, [name]);

  if (loading) {
    return (
      <div className="pt-32 text-center text-lg font-semibold">
        Memuat produk kategori...
      </div>
    );
  }

  if (error) {
    return (
      <div className="pt-32 text-center text-red-600 font-semibold">
        {error}
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 pt-32 pb-20">
      <h1 className="text-3xl font-bold mb-6 capitalize">
        Kategori: {name}
      </h1>

      {products.length === 0 ? (
        <p className="text-center text-gray-500">
          Tidak ada produk di kategori ini
        </p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-6">
          {products.map((product) => (
            <ProductCard key={product._id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
};

export default Category;
