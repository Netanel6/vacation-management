import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from "typeorm";
import type { Role } from "../../domain/types";

// Every column declares its type: the CEF build uses esbuild, which emits no decorator metadata.
@Entity("users")
export class User {
  @PrimaryGeneratedColumn("uuid") id!: string;
  @Column({ type: "text", unique: true }) email!: string;
  @Column({ name: "full_name", type: "text" }) fullName!: string;
  @Column({ name: "password_hash", type: "text", select: false }) passwordHash!: string;
  @Column({ type: "enum", enum: ["REQUESTER", "VALIDATOR"], enumName: "user_role" }) role!: Role;
  @CreateDateColumn({ name: "created_at", type: "timestamptz" }) createdAt!: Date;
}
