// src/pages/dashboard/ImageManagement.js
import React, { useState } from 'react';
import { storage, ref, uploadBytes, getDownloadURL, db, doc, updateDoc } from '../../firebase';

const ImageManagement = ({ futsalData }) => {
  const [images, setImages] = useState(futsalData.images || []);
  const [uploading, setUploading] = useState(false);

  const handleImageUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setUploading(true);
    try {
      const storageRef = ref(storage, `futsals/${futsalData.ownerId}/images/${file.name}`);
      await uploadBytes(storageRef, file);
      const downloadURL = await getDownloadURL(storageRef);
      
      const updatedImages = [...images, downloadURL];
      setImages(updatedImages);
      
      // Update Firestore
      const docRef = doc(db, 'futsals', futsalData.ownerId);
      await updateDoc(docRef, { images: updatedImages });
    } catch (error) {
      console.error('Error uploading image:', error);
    } finally {
      setUploading(false);
    }
  };

  const removeImage = async (index) => {
    const updatedImages = images.filter((_, i) => i !== index);
    setImages(updatedImages);
    
    try {
      const docRef = doc(db, 'futsals', futsalData.ownerId);
      await updateDoc(docRef, { images: updatedImages });
    } catch (error) {
      console.error('Error removing image:', error);
    }
  };

  return (
    <div className="image-management">
      <h2>Futsal Images</h2>
      
      <div className="upload-section">
        <input
          type="file"
          id="image-upload"
          accept="image/*"
          onChange={handleImageUpload}
          disabled={uploading}
          style={{ display: 'none' }}
        />
        <label htmlFor="image-upload" className="upload-button">
          {uploading ? 'Uploading...' : 'Upload New Image'}
        </label>
      </div>
      
      <div className="image-gallery">
        {images.map((imageUrl, index) => (
          <div key={index} className="image-item">
            <img src={imageUrl} alt={`Futsal ${index + 1}`} />
            <button onClick={() => removeImage(index)}>Remove</button>
          </div>
        ))}
      </div>
    </div>
  );
};

export default ImageManagement;