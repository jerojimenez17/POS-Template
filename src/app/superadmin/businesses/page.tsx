
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { auth } from "../../../../auth";
import { apiFetch } from "@/lib/api/client";
import Link from "next/link";
import { Button } from "@/components/ui/button";

type ApiBusiness = {
  id: string;
  name: string;
  slug: string;
  owner_name: string | null;
  owner_email: string | null;
  products_count: number;
  orders_count: number;
  users_count: number;
  created_at: string;
};

export default async function BusinessesPage() {
  await auth();
  const businesses = await apiFetch<ApiBusiness[]>("/admin/businesses");

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">Business Management</h1>

      <Card>
        <CardHeader>
          <CardTitle>All Businesses</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Slug</TableHead>
                <TableHead>Owner</TableHead>
                <TableHead>Products</TableHead>
                <TableHead>Orders</TableHead>
                <TableHead>Created At</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {businesses.map((business) => (
                <TableRow key={business.id}>
                  <TableCell>{business.name}</TableCell>
                  <TableCell>{business.slug}</TableCell>
                  <TableCell>
                    {business.owner_email || business.owner_name || "N/A"}
                  </TableCell>
                  <TableCell>{business.products_count}</TableCell>
                  <TableCell>{business.orders_count}</TableCell>
                  <TableCell>
                    {new Date(business.created_at).toLocaleDateString()}
                  </TableCell>
                  <TableCell>
                    <div className="flex space-x-2">
                      <Button asChild variant="outline" size="sm">
                        <Link href={`/superadmin/businesses/${business.id}/arca`}>
                          ARCA
                        </Link>
                      </Button>
                      <Button
                        asChild
                        variant="outline"
                        size="sm"
                        className="bg-slate-50 hover:bg-slate-100 border-slate-300 dark:border-slate-700"
                      >
                        <Link
                          href={`/superadmin/businesses/${business.id}/features`}
                        >
                          Features
                        </Link>
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
