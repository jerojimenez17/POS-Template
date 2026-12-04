
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PromoteUserButton } from "@/components/Superadmin/promote-button";
import { requireSuperAdminPage } from "@/lib/superadmin";
import { apiFetch } from "@/lib/api/client";
import type { UserRole } from "@/lib/roles";

type ApiAdminUser = {
  id: string;
  name: string | null;
  email: string | null;
  role: string;
  status: string;
  business_id: string | null;
  business_name: string | null;
};

export default async function SuperAdminDashboard() {
  await requireSuperAdminPage();
  const users = await apiFetch<ApiAdminUser[]>("/admin/users?limit=500");

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">Administradores de negocio</h1>

      <Card>
        <CardHeader>
          <CardTitle>Administradores</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Email</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Business</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {users.map((user) => (
                <TableRow key={user.id}>
                  <TableCell>{user.email}</TableCell>
                  <TableCell>{user.name}</TableCell>
                  <TableCell>{user.role}</TableCell>
                  <TableCell>{user.status}</TableCell>
                  <TableCell>{user.business_name || "None"}</TableCell>
                  <TableCell>
                    <PromoteUserButton
                      userId={user.id}
                      currentRole={user.role as UserRole}
                      hasBusiness={!!user.business_id}
                    />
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
