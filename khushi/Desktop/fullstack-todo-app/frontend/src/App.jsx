import Home from "./pages/Home";
import { TaskProvider } from "./context/TaskContext";
import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";

function App() {
  return (
    <TaskProvider>
      <ToastContainer />
      <Home />
    </TaskProvider>
  );
}

export default App;
