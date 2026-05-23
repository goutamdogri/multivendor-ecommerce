import express, { Express, Request, Response } from "express";

const app: Express = express();
const port = process.env.PORT || 3000;

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.get("/", (req: Request, res: Response) => {
  res.json({ message: "Welcome to the Multivendor Ecommerce API" });
});

app.listen(port, () => {
  console.log(`Server is running at http://localhost:${port}`);
});
