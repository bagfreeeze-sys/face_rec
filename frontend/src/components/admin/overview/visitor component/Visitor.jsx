import React, { useState, useEffect } from "react";
import {
  Table,
  Button,
  InputGroup,
  Form,
  Spinner,
  Alert,
} from "react-bootstrap";
import { FaSearch, FaSignInAlt, FaSignOutAlt } from "react-icons/fa";
import "../visitor component/visitor.css";

const Visitor = () => {
  const [visitors, setVisitors] = useState([]);
  const [filteredVisitors, setFilteredVisitors] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [timeOutLoading, setTimeOutLoading] = useState({});

  // Fetch visitors from backend
  const fetchVisitors = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("http://localhost:8081/api/visitors");
      if (!res.ok) throw new Error("Failed to fetch visitors");
      const data = await res.json();
      setVisitors(data);
      setFilteredVisitors(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Initial load + auto-refresh every 10 seconds
  useEffect(() => {
    fetchVisitors();
    const interval = setInterval(fetchVisitors, 10000); // Refresh every 10s
    return () => clearInterval(interval);
  }, []);

  // Search filter
  useEffect(() => {
    const term = searchTerm.toLowerCase();
    const filtered = visitors.filter(
      (v) =>
        v.name.toLowerCase().includes(term) ||
        v.purpose.toLowerCase().includes(term) ||
        v.contact_num.includes(term)
    );
    setFilteredVisitors(filtered);
  }, [searchTerm, visitors]);

  // Format datetime
  const formatDateTime = (isoString) => {
    if (!isoString) return "-";
    const date = new Date(isoString);
    return date.toLocaleString("en-PH", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });
  };

  // Time Out function
  const handleTimeOut = async (id) => {
    setTimeOutLoading((prev) => ({ ...prev, [id]: true }));
    try {
      const res = await fetch(
        `http://localhost:8081/api/visitors/logout/${id}`,
        {
          method: "PUT",
        }
      );
      if (res.ok) {
        await fetchVisitors(); // Refresh list
      } else {
        const data = await res.json();
        alert(data.error || "Failed to time out");
      }
    } catch (err) {
      alert("Network error: " + err.message);
    } finally {
      setTimeOutLoading((prev) => ({ ...prev, [id]: false }));
    }
  };

  return (
    <div className="visitor-container p-4">
      <div className="d-flex justify-content-between align-items-center mb-4">
        <h2 className="mb-0 fw-bold text-primary">Visitor Logs</h2>
        <div className="text-muted small">
          Total: <strong>{filteredVisitors.length}</strong> visitors
        </div>
      </div>

      {/* Search Bar */}
      <InputGroup className="mb-4 w-100 w-md-50">
        <InputGroup.Text className="bg-white border-end-0">
          <FaSearch className="text-muted" />
        </InputGroup.Text>
        <Form.Control
          placeholder="Search by name, purpose, or contact..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="border-start-0"
        />
      </InputGroup>

      {/* Loading State */}
      {loading && (
        <div className="text-center py-5">
          <Spinner animation="border" variant="primary" />
          <p className="mt-2 text-muted">Loading visitors...</p>
        </div>
      )}

      {/* Error State */}
      {error && !loading && (
        <Alert variant="danger" className="d-flex align-items-center">
          <strong>Error:</strong> {error}
          <Button
            variant="outline-danger"
            size="sm"
            className="ms-auto"
            onClick={fetchVisitors}
          >
            Retry
          </Button>
        </Alert>
      )}

      {/* Table */}
      {!loading && !error && (
        <div className="table-responsive shadow-sm rounded">
          <Table striped bordered hover className="mb-0 align-middle">
            <thead className="table-primary text-dark">
              <tr>
                <th>#</th>
                <th>Name</th>
                <th>Gender</th>
                <th>Purpose</th>
                <th>Contact</th>
                <th>Address</th>
                <th>Visit Date</th>
                <th>Time In</th>
                <th>Time Out</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {filteredVisitors.length === 0 ? (
                <tr>
                  <td colSpan="11" className="text-center py-4 text-muted">
                    {searchTerm
                      ? "No visitors match your search."
                      : "No visitors yet."}
                  </td>
                </tr>
              ) : (
                filteredVisitors.map((v, index) => (
                  <tr key={v.id}>
                    <td className="fw-bold">{index + 1}</td>
                    <td>
                      <div className="d-flex align-items-center">
                        <div
                          className="bg-primary text-white rounded-circle d-flex align-items-center justify-content-center me-2"
                          style={{
                            width: "38px",
                            height: "38px",
                            fontSize: "0.9rem",
                          }}
                        >
                          {v.name.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <div className="fw-semibold">{v.name}</div>
                          <small className="text-muted">
                            DOB: {new Date(v.dob).toLocaleDateString()}
                          </small>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span
                        className={`badge ${
                          v.gender === "Male" ? "bg-info" : "bg-pink"
                        }`}
                      >
                        {v.gender}
                      </span>
                    </td>
                    <td>{v.purpose}</td>
                    <td>
                      <a
                        href={`tel:${v.contact_num}`}
                        className="text-decoration-none"
                      >
                        {v.contact_num}
                      </a>
                    </td>
                    <td>
                      <small>
                        {v.barangay}, {v.city}, {v.province}
                      </small>
                    </td>
                    <td>
                      {new Date(v.visit_date).toLocaleDateString("en-PH")}
                    </td>
                    <td>{formatDateTime(v.time_in)}</td>
                    <td>{v.time_out ? formatDateTime(v.time_out) : "-"}</td>
                    <td>
                      {v.time_out ? (
                        <span className="badge bg-success">Checked Out</span>
                      ) : (
                        <span className="badge bg-warning text-dark">
                          Inside
                        </span>
                      )}
                    </td>
                    <td>
                      {!v.time_out ? (
                        <Button
                          variant="outline-danger"
                          size="sm"
                          onClick={() => handleTimeOut(v.id)}
                          disabled={timeOutLoading[v.id]}
                          className="d-flex align-items-center gap-1"
                        >
                          {timeOutLoading[v.id] ? (
                            <>
                              <Spinner animation="border" size="sm" />
                              Logging...
                            </>
                          ) : (
                            <>
                              <FaSignOutAlt /> Time Out
                            </>
                          )}
                        </Button>
                      ) : (
                        <span className="text-success small">
                          <FaSignInAlt /> Done
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </Table>
        </div>
      )}

      {/* Footer */}
      <div className="mt-4 text-center text-muted small">
        <p className="mb-0">
          Auto-refresh every 10 seconds • Last updated:{" "}
          {new Date().toLocaleTimeString()}
        </p>
      </div>

      {/* Custom CSS */}
      <style jsx>{`
        .bg-pink {
          background-color: #d63384 !important;
        }
        .table-primary {
          background: linear-gradient(90deg, #0d6efd, #0dcaf0) !important;
        }
        .badge {
          font-size: 0.75rem;
        }
        .table-responsive {
          border-radius: 12px;
          overflow: hidden;
        }
      `}</style>
    </div>
  );
};

export default Visitor;
