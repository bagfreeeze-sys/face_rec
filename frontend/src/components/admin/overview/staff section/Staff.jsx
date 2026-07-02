// components/Staff.js
import React, { useState, useEffect } from "react";
import {
  Table,
  Button,
  Form,
  Modal,
  InputGroup,
  Spinner,
  Alert,
} from "react-bootstrap";
import {
  FaSearch,
  FaEdit,
  FaTrash,
  FaPlus,
  FaExclamationTriangle,
} from "react-icons/fa";
import axios from "axios";
import "../staff section/staff.css";

const API_URL = "http://localhost:8081/api/users";
const IMAGE_BASE = "http://localhost:8081";

const Staff = () => {
  const [staffMembers, setStaffMembers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [imagePreview, setImagePreview] = useState(null);
  const [currentStaff, setCurrentStaff] = useState({
    id: null,
    name: "",
    email: "",
    position: "",
    department: "",
    imageFile: null,
  });
  const [searchTerm, setSearchTerm] = useState("");
  const [modalLoading, setModalLoading] = useState(false);

  const positions = ["Security Guard", "Teacher", "Faculty Staff"];
  const departments = ["Security", "Academics", "Administration"];

  // === FETCH STAFF ONLY ===
  const fetchStaff = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await axios.get(`${API_URL}`);
      const staffUsers = res.data.filter((u) => u.role === "staff");
      setStaffMembers(staffUsers);
    } catch (err) {
      setError("Failed to fetch staff");
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStaff();
  }, []);

  // === IMAGE CHANGE ===
  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setCurrentStaff({ ...currentStaff, imageFile: file });
      setImagePreview(URL.createObjectURL(file));
    }
  };

  // === OPEN MODAL (Add/Edit) ===
  const handleAddEdit = (staff = {}) => {
    setCurrentStaff({
      id: staff.id || null,
      name: staff.name || "",
      email: staff.email || "",
      position: staff.position || "",
      department: staff.department || "",
      imageFile: null,
    });
    setImagePreview(
      staff.photo_path ? `${IMAGE_BASE}${staff.photo_path}` : null
    );
    setShowModal(true);
  };

  // === CLOSE MODAL ===
  const handleClose = () => {
    setShowModal(false);
    setImagePreview(null);
    setCurrentStaff({
      id: null,
      name: "",
      email: "",
      position: "",
      department: "",
      imageFile: null,
    });
    setModalLoading(false);
  };

  // === SUBMIT (Add/Edit) ===
  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setModalLoading(true);

    const formData = new FormData();
    formData.append("name", currentStaff.name);
    formData.append("email", currentStaff.email);
    formData.append("position", currentStaff.position);
    formData.append("department", currentStaff.department);
    if (currentStaff.imageFile) {
      formData.append("photo", currentStaff.imageFile);
    }

    try {
      if (currentStaff.id) {
        await axios.put(`${API_URL}/staff/${currentStaff.id}`, formData);
      } else {
        await axios.post(`${API_URL}/staff`, formData);
      }
      await fetchStaff();
      handleClose();
    } catch (err) {
      setError(
        currentStaff.id ? "Failed to update staff" : "Failed to add staff"
      );
      console.error(err.response?.data || err);
    } finally {
      setModalLoading(false);
    }
  };

  // === DELETE STAFF ===
  const handleDelete = async (id) => {
    if (!window.confirm("Are you sure you want to delete this staff member?"))
      return;
    try {
      await axios.delete(`${API_URL}/${id}`);
      setStaffMembers(staffMembers.filter((s) => s.id !== id));
    } catch (err) {
      setError("Failed to delete staff");
      console.error(err);
    }
  };

  // === SEARCH FILTER ===
  const filteredStaff = staffMembers.filter((staff) => {
    const search = searchTerm.toLowerCase();
    return (
      (staff.name || "").toLowerCase().includes(search) ||
      (staff.position || "").toLowerCase().includes(search) ||
      (staff.department || "").toLowerCase().includes(search) ||
      (staff.email || "").toLowerCase().includes(search) ||
      (staff.id?.toString() || "").includes(search)
    );
  });

  return (
    <div className="staff-container p-4">
      <h2 className="mb-4 text-primary fw-bold">Staff Management</h2>

      {/* ERROR ALERT */}
      {error && (
        <Alert variant="danger" className="d-flex align-items-center mb-3">
          <FaExclamationTriangle className="me-2" />
          {error}
        </Alert>
      )}

      {/* ACTION BAR */}
      <div className="d-flex justify-content-between mb-3 flex-wrap gap-2">
        <Button variant="success" onClick={() => handleAddEdit()}>
          <FaPlus className="me-1" /> Add Staff
        </Button>
        <InputGroup style={{ maxWidth: "400px" }}>
          <InputGroup.Text className="bg-primary text-white">
            <FaSearch />
          </InputGroup.Text>
          <Form.Control
            placeholder="Search by name, position, department, email, or ID"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="shadow-sm"
          />
        </InputGroup>
      </div>

      {/* LOADING */}
      {loading && staffMembers.length === 0 ? (
        <div className="text-center py-5">
          <Spinner animation="border" variant="primary" />
          <p className="mt-2 text-muted">Loading staff members...</p>
        </div>
      ) : (
        <div className="table-responsive shadow-sm rounded">
          <Table striped bordered hover responsive className="mb-0">
            <thead className="table-primary text-white">
              <tr>
                <th className="text-center">ID</th>
                <th>Photo</th>
                <th>Name</th>
                <th>Position</th>
                <th>Department</th>
                <th>Email</th>
                <th className="text-center">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredStaff.length === 0 ? (
                <tr>
                  <td colSpan="7" className="text-center text-muted py-4">
                    {searchTerm
                      ? "No staff found matching your search"
                      : "No staff members yet"}
                  </td>
                </tr>
              ) : (
                filteredStaff.map((staff) => (
                  <tr key={staff.id}>
                    <td className="text-center fw-bold">{staff.id}</td>
                    <td>
                      {staff.photo_path ? (
                        <img
                          src={`${IMAGE_BASE}${staff.photo_path}`}
                          alt={staff.name}
                          className="rounded-circle border border-2 border-light"
                          style={{
                            width: "50px",
                            height: "50px",
                            objectFit: "cover",
                          }}
                        />
                      ) : (
                        <div
                          className="rounded-circle bg-secondary d-flex align-items-center justify-content-center text-white fw-bold"
                          style={{
                            width: "50px",
                            height: "50px",
                            fontSize: "1.2rem",
                          }}
                        >
                          {staff.name.charAt(0).toUpperCase()}
                        </div>
                      )}
                    </td>
                    <td className="fw-semibold">{staff.name}</td>
                    <td>{staff.position || "—"}</td>
                    <td>{staff.department || "—"}</td>
                    <td>
                      <a
                        href={`mailto:${staff.email}`}
                        className="text-primary text-decoration-none"
                      >
                        {staff.email}
                      </a>
                    </td>
                    <td className="text-center">
                      <Button
                        variant="warning"
                        size="sm"
                        className="me-1"
                        onClick={() => handleAddEdit(staff)}
                        title="Edit"
                      >
                        <FaEdit />
                      </Button>
                      <Button
                        variant="danger"
                        size="sm"
                        onClick={() => handleDelete(staff.id)}
                        title="Delete"
                      >
                        <FaTrash />
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </Table>
        </div>
      )}

      {/* MODAL */}
      <Modal show={showModal} onHide={handleClose} size="lg" backdrop="static">
        <Modal.Header closeButton className="bg-primary text-white">
          <Modal.Title>
            {currentStaff.id ? "Edit Staff Member" : "Add New Staff"}
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Form onSubmit={handleSubmit}>
            {/* PROFILE IMAGE */}
            <div className="text-center mb-4">
              <img
                src={
                  imagePreview ||
                  "https://www.seekpng.com/png/full/133-1334822_default-staff-image-person-icon.png"
                }
                alt="Profile"
                className="rounded-circle border border-3 border-primary shadow"
                style={{
                  width: "120px",
                  height: "120px",
                  objectFit: "cover",
                }}
              />
              <Form.Group className="mt-3">
                <Form.Label className="btn btn-outline-primary btn-sm">
                  Change Photo
                  <Form.Control
                    type="file"
                    accept="image/*"
                    onChange={handleImageChange}
                    className="d-none"
                  />
                </Form.Label>
              </Form.Group>
            </div>

            <div className="row g-3">
              <div className="col-md-6">
                <Form.Group>
                  <Form.Label>Full Name *</Form.Label>
                  <Form.Control
                    type="text"
                    value={currentStaff.name}
                    onChange={(e) =>
                      setCurrentStaff({ ...currentStaff, name: e.target.value })
                    }
                    required
                    placeholder="Juan Dela Cruz"
                    className="force-black-text"
                  />
                </Form.Group>
              </div>
              <div className="col-md-6">
                <Form.Group>
                  <Form.Label>Email Address *</Form.Label>
                  <Form.Control
                    type="email"
                    value={currentStaff.email}
                    onChange={(e) =>
                      setCurrentStaff({
                        ...currentStaff,
                        email: e.target.value,
                      })
                    }
                    required
                    placeholder="juan@example.com"
                    className="force-black-text"
                  />
                </Form.Group>
              </div>
            </div>

            <div className="row g-3 mt-2">
              <div className="col-md-6">
                <Form.Group>
                  <Form.Label>Position *</Form.Label>
                  <Form.Select
                    value={currentStaff.position}
                    onChange={(e) =>
                      setCurrentStaff({
                        ...currentStaff,
                        position: e.target.value,
                      })
                    }
                    required
                  >
                    <option value="">Select Position</option>
                    {positions.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </Form.Select>
                </Form.Group>
              </div>
              <div className="col-md-6">
                <Form.Group>
                  <Form.Label>Department *</Form.Label>
                  <Form.Select
                    value={currentStaff.department}
                    onChange={(e) =>
                      setCurrentStaff({
                        ...currentStaff,
                        department: e.target.value,
                      })
                    }
                    required
                  >
                    <option value="">Select Department</option>
                    {departments.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </Form.Select>
                </Form.Group>
              </div>
            </div>

            <div className="d-flex justify-content-end gap-2 mt-4">
              <Button
                variant="secondary"
                onClick={handleClose}
                disabled={modalLoading}
              >
                Cancel
              </Button>
              <Button variant="primary" type="submit" disabled={modalLoading}>
                {modalLoading ? (
                  <>
                    <Spinner size="sm" className="me-1" />
                    Saving...
                  </>
                ) : currentStaff.id ? (
                  "Update Staff"
                ) : (
                  "Add Staff"
                )}
              </Button>
            </div>
          </Form>
        </Modal.Body>
      </Modal>

      {/* CUSTOM CSS TO FORCE BLACK TEXT */}
      <style jsx>{`
        .force-black-text,
        .force-black-text::placeholder,
        .force-black-text:focus {
          color: black !important;
          caret-color: black !important;
          opacity: 1 !important;
        }
        .force-black-text::placeholder {
          color: #6c757d !important;
          opacity: 0.7;
        }
      `}</style>
    </div>
  );
};

export default Staff;
