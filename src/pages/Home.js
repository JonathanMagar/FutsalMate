import { Link } from 'react-router-dom';

export default function Home() {
  return (
    <div>
      <h1>Welcome to FutsalMate</h1>
      <nav>
        <Link to="/login">Login</Link> | 
        <Link to="/signup">Signup</Link>
      </nav>
    </div>
  );
}