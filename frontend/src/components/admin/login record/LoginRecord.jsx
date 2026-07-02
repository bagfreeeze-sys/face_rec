// LoginRecord.js
import React, { useState, useEffect } from "react";
import {
  Table,
  Pagination,
  Form,
  InputGroup,
  Spinner,
  Alert,
} from "react-bootstrap";
import { FaSearch } from "react-icons/fa";
import "../login record/loginrecord.css";

const LoginRecord = () => {
  const [currentPage, setCurrentPage] = useState(1);
  const [searchTerm, setSearchTerm] = useState("");
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const itemsPerPage = 10;

  // === FETCH LOGS FROM API ===
  useEffect(() => {
    const fetchLogs = async () => {
      try {
        setLoading(true);
        const response = await fetch(
          "http://localhost:8081/api/attendance/logs"
        );
        if (!response.ok) throw new Error("Failed to fetch logs");
        const data = await response.json();

        // FIX: Use correct field names from backend
        const formattedData = data.map((log) => ({
          id: log.id,
          name: log.full_name || "Unknown User",
          timeIn: formatDateTime(log.time_in),
          timeOut: log.time_out ? formatDateTime(log.time_out) : "—",
          status: log.status === "IN" ? "In" : "Out",
        }));

        setLogs(formattedData);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchLogs();
  }, []);

  // === FORMAT DATE & TIME ===
  const formatDateTime = (dateString) => {
    if (!dateString) return "—";
    const date = new Date(dateString);
    return date.toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: true,
    });
  };

  // === FILTER DATA ===
  const filteredData = logs.filter(
    (item) =>
      item.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.status.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // === PAGINATION ===
  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentItems = filteredData.slice(indexOfFirstItem, indexOfLastItem);
  const totalPages = Math.ceil(filteredData.length / itemsPerPage);

  const paginate = (pageNumber) => setCurrentPage(pageNumber);

  return (
    <div className="login-record-container p-4">
      <h2 className="mb-4 text-center fw-bold">Attendance Records</h2>

      {/* Search Bar */}
      <InputGroup className="mb-4">
        <InputGroup.Text className="bg-primary text-white">
          <FaSearch />
        </InputGroup.Text>
        <Form.Control
          placeholder="Search by name or status..."
          value={searchTerm}
          onChange={(e) => {
            setSearchTerm(e.target.value);
            setCurrentPage(1);
          }}
          className="shadow-sm"
        />
      </InputGroup>

      {/* Loading */}
      {loading && (
        <div className="text-center my-5">
          <Spinner animation="border" variant="primary" />
          <p className="mt-2">Loading attendance logs...</p>
        </div>
      )}

      {/* Error */}
      {error && (
        <Alert variant="danger" className="text-center">
          <strong>Error:</strong> {error}
        </Alert>
      )}

      {/* Table */}
      {!loading && !error && (
        <>
          <div className="table-responsive shadow-sm rounded">
            <Table striped bordered hover className="mb-0">
              <thead className="table-primary">
                <tr>
                  <th className="text-center">#</th>
                  <th>Name</th>
                  <th>Time In</th>
                  <th>Time Out</th>
                  <th className="text-center">Status</th>
                </tr>
              </thead>
              <tbody>
                {currentItems.length > 0 ? (
                  currentItems.map((item, index) => (
                    <tr key={item.id}>
                      <td className="text-center">
                        {indexOfFirstItem + index + 1}
                      </td>
                      <td className="fw-semibold">{item.name}</td>
                      <td>{item.timeIn}</td>
                      <td>{item.timeOut}</td>
                      <td className="text-center">
                        <span
                          className={`badge rounded-pill ${
                            item.status === "In" ? "bg-success" : "bg-danger"
                          }`}
                        >
                          {item.status}
                        </span>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="5" className="text-center py-4 text-muted">
                      No records found
                    </td>
                  </tr>
                )}
              </tbody>
            </Table>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <Pagination className="justify-content-center mt-4">
              <Pagination.Prev
                onClick={() => paginate(currentPage - 1)}
                disabled={currentPage === 1}
              />
              {Array.from({ length: totalPages }, (_, i) => (
                <Pagination.Item
                  key={i + 1}
                  active={i + 1 === currentPage}
                  onClick={() => paginate(i + 1)}
                >
                  {i + 1}
                </Pagination.Item>
              ))}
              <Pagination.Next
                onClick={() => paginate(currentPage + 1)}
                disabled={currentPage === totalPages}
              />
            </Pagination>
          )}
        </>
      )}
    </div>
  );
};

export default LoginRecord;
