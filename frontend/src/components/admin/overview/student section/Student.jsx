// components/Student.jsx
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
import { FaSearch, FaEdit, FaTrash, FaPlus } from "react-icons/fa";
import axios from "axios";
import "../student section/student.css";

const API_URL = "http://localhost:8081/api/users/student";
const IMAGE_BASE = "http://localhost:8081";

const Student = () => {
  const [students, setStudents] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [imagePreview, setImagePreview] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [searchTerm, setSearchTerm] = useState("");

  const [currentStudent, setCurrentStudent] = useState({
    id: null,
    first_name: "",
    middle_name: "",
    last_name: "",
    gender: "",
    dob: "",
    year_level: "",
    civil_status: "",
    contact_num: "",
    province: "",
    city: "",
    brgy: "",
    photo_path: "",
    imageFile: null,
  });

  const fetchStudents = async () => {
    setLoading(true);
    try {
      const res = await axios.get("http://localhost:8081/api/users");
      const studentUsers = res.data.filter((u) => u.role === "student");
      setStudents(studentUsers);
      setError("");
    } catch (err) {
      setError("Failed to load students");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStudents();
  }, []);

  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setCurrentStudent({ ...currentStudent, imageFile: file });
      setImagePreview(URL.createObjectURL(file));
    }
  };

  const handleAddEdit = (student = {}) => {
    setCurrentStudent({
      id: student.id || null,
      first_name: student.first_name || "",
      middle_name: student.middle_name || "",
      last_name: student.last_name || "",
      gender: student.gender || "",
      dob: student.dob ? student.dob.split("T")[0] : "",
      year_level: student.year_level || "",
      civil_status: student.civil_status || "",
      contact_num: student.contact_num || "",
      province: student.province || "",
      city: student.city || "",
      brgy: student.brgy || "",
      photo_path: student.photo_path || "",
      imageFile: null,
    });
    setImagePreview(
      student.photo_path ? `${IMAGE_BASE}${student.photo_path}` : null
    );
    setShowModal(true);
  };

  const handleClose = () => {
    setShowModal(false);
    setImagePreview(null);
    setCurrentStudent({
      id: null,
      first_name: "",
      middle_name: "",
      last_name: "",
      gender: "",
      dob: "",
      year_level: "",
      civil_status: "",
      contact_num: "",
      province: "",
      city: "",
      brgy: "",
      photo_path: "",
      imageFile: null,
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    const formData = new FormData();
    formData.append("first_name", currentStudent.first_name);
    formData.append("middle_name", currentStudent.middle_name);
    formData.append("last_name", currentStudent.last_name);
    formData.append("gender", currentStudent.gender);
    formData.append("dob", currentStudent.dob);
    formData.append("year_level", currentStudent.year_level);
    formData.append("civil_status", currentStudent.civil_status);
    formData.append("contact_num", currentStudent.contact_num);
    formData.append("province", currentStudent.province);
    formData.append("city", currentStudent.city);
    formData.append("brgy", currentStudent.brgy);
    if (currentStudent.imageFile)
      formData.append("photo", currentStudent.imageFile);

    try {
      if (currentStudent.id) {
        await axios.put(`${API_URL}/${currentStudent.id}`, formData);
      } else {
        await axios.post(API_URL, formData);
      }
      fetchStudents();
      handleClose();
    } catch (err) {
      setError(
        currentStudent.id ? "Failed to update" : "Failed to add student"
      );
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Delete this student?")) return;
    try {
      await axios.delete(`http://localhost:8081/api/users/${id}`);
      setStudents(students.filter((s) => s.id !== id));
    } catch (err) {
      setError("Failed to delete");
    }
  };

  const filteredStudents = students.filter((s) => {
    const fullName = `${s.first_name} ${s.middle_name || ""} ${
      s.last_name
    }`.toLowerCase();
    const search = searchTerm.toLowerCase();
    return (
      fullName.includes(search) ||
      (s.contact_num && s.contact_num.includes(search)) ||
      (s.id && s.id.toString().includes(search)) ||
      (s.year_level && s.year_level.toLowerCase().includes(search))
    );
  });

  return (
    <div className="student-container p-4">
      <h2 className="mb-4 text-primary fw-bold">Student Management</h2>

      {error && <Alert variant="danger">{error}</Alert>}

      <div className="d-flex justify-content-between mb-3 flex-wrap gap-2">
        <Button
          variant="success"
          onClick={() => handleAddEdit()}
          disabled={loading}
        >
          <FaPlus className="me-1" /> Add Student
        </Button>
        <InputGroup style={{ maxWidth: "400px" }}>
          <InputGroup.Text className="bg-primary text-white">
            <FaSearch />
          </InputGroup.Text>
          <Form.Control
            placeholder="Search by name, contact, ID, or year level"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="shadow-sm"
          />
        </InputGroup>
      </div>

      {loading && !students.length ? (
        <div className="text-center my-5">
          <Spinner animation="border" variant="primary" />
          <p className="mt-2 text-muted">Loading students...</p>
        </div>
      ) : (
        <div className="table-responsive shadow-sm rounded">
          <Table striped bordered hover className="mb-0">
            <thead className="table-primary text-white">
              <tr>
                <th className="text-center">ID</th>
                <th>Photo</th>
                <th>Name</th>
                <th>Gender</th>
                <th>DOB</th>
                <th>Year Level</th>
                <th>Contact</th>
                <th>Address</th>
                <th className="text-center">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredStudents.length === 0 ? (
                <tr>
                  <td colSpan="9" className="text-center text-muted py-4">
                    {searchTerm ? "No students found" : "No students yet"}
                  </td>
                </tr>
              ) : (
                filteredStudents.map((s) => (
                  <tr key={s.id}>
                    <td className="text-center fw-bold">{s.id}</td>
                    <td>
                      {s.photo_path ? (
                        <img
                          src={`${IMAGE_BASE}${s.photo_path}`}
                          alt={s.first_name}
                          className="rounded-circle border border-2 border-light"
                          style={{
                            width: 40,
                            height: 40,
                            objectFit: "cover",
                          }}
                        />
                      ) : (
                        <div
                          className="rounded-circle bg-secondary d-flex align-items-center justify-content-center text-white fw-bold"
                          style={{
                            width: 40,
                            height: 40,
                            fontSize: "1rem",
                          }}
                        >
                          {s.first_name[0]}
                        </div>
                      )}
                    </td>
                    <td>
                      <div>
                        <strong>
                          {s.first_name} {s.middle_name} {s.last_name}
                        </strong>
                        <br />
                        <small className="text-muted">
                          {s.contact_num || "No contact"}
                        </small>
                      </div>
                    </td>
                    <td>{s.gender || "-"}</td>
                    <td>{s.dob?.split("T")[0] || "-"}</td>
                    <td>
                      <strong>{s.year_level || "-"}</strong>
                    </td>
                    <td>{s.contact_num || "-"}</td>
                    <td>
                      <small>
                        {s.brgy}, {s.city}, {s.province}
                      </small>
                    </td>
                    <td className="text-center">
                      <Button
                        size="sm"
                        variant="warning"
                        className="me-1"
                        onClick={() => handleAddEdit(s)}
                        title="Edit"
                      >
                        <FaEdit />
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={() => handleDelete(s.id)}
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
            {currentStudent.id ? "Edit Student" : "Add New Student"}
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Form onSubmit={handleSubmit}>
            {/* PHOTO */}
            <div className="text-center mb-4">
              <img
                src={
                  imagePreview ||
                  "https://www.seekpng.com/png/full/133-1334822_default-staff-image-person-icon.png"
                }
                alt="Preview"
                className="rounded-circle border border-3 border-primary shadow"
                style={{
                  width: 120,
                  height: 120,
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
              <div className="col-md-4">
                <Form.Group>
                  <Form.Label>First Name *</Form.Label>
                  <Form.Control
                    type="text"
                    value={currentStudent.first_name}
                    onChange={(e) =>
                      setCurrentStudent({
                        ...currentStudent,
                        first_name: e.target.value,
                      })
                    }
                    required
                    placeholder="Juan"
                    className="force-black-text"
                  />
                </Form.Group>
              </div>
              <div className="col-md-4">
                <Form.Group>
                  <Form.Label>Middle Name</Form.Label>
                  <Form.Control
                    type="text"
                    value={currentStudent.middle_name}
                    onChange={(e) =>
                      setCurrentStudent({
                        ...currentStudent,
                        middle_name: e.target.value,
                      })
                    }
                    placeholder="Santos"
                    className="force-black-text"
                  />
                </Form.Group>
              </div>
              <div className="col-md-4">
                <Form.Group>
                  <Form.Label>Last Name *</Form.Label>
                  <Form.Control
                    type="text"
                    value={currentStudent.last_name}
                    onChange={(e) =>
                      setCurrentStudent({
                        ...currentStudent,
                        last_name: e.target.value,
                      })
                    }
                    required
                    placeholder="Dela Cruz"
                    className="force-black-text"
                  />
                </Form.Group>
              </div>
            </div>

            <div className="row g-3 mt-2">
              <div className="col-md-6">
                <Form.Group>
                  <Form.Label>Gender *</Form.Label>
                  <Form.Select
                    value={currentStudent.gender}
                    onChange={(e) =>
                      setCurrentStudent({
                        ...currentStudent,
                        gender: e.target.value,
                      })
                    }
                    required
                  >
                    <option value="">Select Gender</option>
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                  </Form.Select>
                </Form.Group>
              </div>
              <div className="col-md-6">
                <Form.Group>
                  <Form.Label>Date of Birth *</Form.Label>
                  <Form.Control
                    type="date"
                    value={currentStudent.dob}
                    onChange={(e) =>
                      setCurrentStudent({
                        ...currentStudent,
                        dob: e.target.value,
                      })
                    }
                    required
                  />
                </Form.Group>
              </div>
            </div>

            <div className="row g-3 mt-2">
              <div className="col-md-6">
                <Form.Group>
                  <Form.Label>Year Level</Form.Label>
                  <Form.Select
                    value={currentStudent.year_level}
                    onChange={(e) =>
                      setCurrentStudent({
                        ...currentStudent,
                        year_level: e.target.value,
                      })
                    }
                  >
                    <option value="">Select Year Level</option>
                    {[
                      "Grade 7",
                      "Grade 8",
                      "Grade 9",
                      "Grade 10",
                      "Grade 11",
                      "Grade 12",
                    ].map((level) => (
                      <option key={level} value={level}>
                        {level}
                      </option>
                    ))}
                  </Form.Select>
                </Form.Group>
              </div>
              <div className="col-md-6">
                <Form.Group>
                  <Form.Label>Civil Status</Form.Label>
                  <Form.Select
                    value={currentStudent.civil_status}
                    onChange={(e) =>
                      setCurrentStudent({
                        ...currentStudent,
                        civil_status: e.target.value,
                      })
                    }
                  >
                    <option value="">Select</option>
                    <option>Single</option>
                    <option>Married</option>
                    <option>Divorced</option>
                    <option>Widowed</option>
                  </Form.Select>
                </Form.Group>
              </div>
            </div>

            <div className="row g-3 mt-2">
              <div className="col-md-6">
                <Form.Group>
                  <Form.Label>Contact Number</Form.Label>
                  <Form.Control
                    type="text"
                    value={currentStudent.contact_num}
                    onChange={(e) =>
                      setCurrentStudent({
                        ...currentStudent,
                        contact_num: e.target.value,
                      })
                    }
                    placeholder="09123456789"
                    className="force-black-text"
                  />
                </Form.Group>
              </div>
              <div className="col-md-6">
                <Form.Group>
                  <Form.Label>Province *</Form.Label>
                  <Form.Control
                    type="text"
                    value={currentStudent.province}
                    onChange={(e) =>
                      setCurrentStudent({
                        ...currentStudent,
                        province: e.target.value,
                      })
                    }
                    required
                    placeholder="Cavite"
                    className="force-black-text"
                  />
                </Form.Group>
              </div>
            </div>

            <div className="row g-3 mt-2">
              <div className="col-md-6">
                <Form.Group>
                  <Form.Label>City *</Form.Label>
                  <Form.Control
                    type="text"
                    value={currentStudent.city}
                    onChange={(e) =>
                      setCurrentStudent({
                        ...currentStudent,
                        city: e.target.value,
                      })
                    }
                    required
                    placeholder="Dasmariñas"
                    className="force-black-text"
                  />
                </Form.Group>
              </div>
              <div className="col-md-6">
                <Form.Group>
                  <Form.Label>Barangay *</Form.Label>
                  <Form.Control
                    type="text"
                    value={currentStudent.brgy}
                    onChange={(e) =>
                      setCurrentStudent({
                        ...currentStudent,
                        brgy: e.target.value,
                      })
                    }
                    required
                    placeholder="Salitran"
                    className="force-black-text"
                  />
                </Form.Group>
              </div>
            </div>

            <div className="d-flex justify-content-end gap-2 mt-4">
              <Button
                variant="secondary"
                onClick={handleClose}
                disabled={loading}
              >
                Cancel
              </Button>
              <Button variant="primary" type="submit" disabled={loading}>
                {loading ? (
                  <>
                    <Spinner size="sm" className="me-1" />
                    Saving...
                  </>
                ) : currentStudent.id ? (
                  "Update Student"
                ) : (
                  "Add Student"
                )}
              </Button>
            </div>
          </Form>
        </Modal.Body>
      </Modal>

      {/* FORCE BLACK TEXT CSS */}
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

export default Student;
